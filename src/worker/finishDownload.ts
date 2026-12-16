import { copyFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import type { Db } from "../db/client.js";
import type { AppConfig } from "../config.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import { getJob, updateJob, type JobRow } from "../db/repos/jobs.js";
import { upsertTrack } from "../db/repos/tracks.js";
import { addEvent } from "../db/repos/events.js";
import { addReview } from "../db/repos/review.js";
import { probeFile } from "../validate/probe.js";
import { moveToQuarantine, promoteToLibrary, stagingPathFor } from "../validate/promote.js";

type Deps = { db: Db; config: AppConfig; mb: MusicBrainzClient };

/**
 * Validates a downloaded file and promotes it into the library.
 * Returns the job when the track became ready, otherwise null.
 */
export async function finishDownload(
  { db, config, mb }: Deps,
  jobId: string,
  sourcePath: string,
): Promise<JobRow | null> {
  const job = getJob(db, jobId);
  if (!job) return null;
  updateJob(db, jobId, { status: "validating", progress: 0.95 });
  const staged = stagingPathFor(config.STAGING_DIR, `${job.recording_mbid}_${basename(sourcePath)}`);
  if (sourcePath !== staged) copyFileSync(sourcePath, staged);

  const probe = await probeFile(staged, {
    durationSec: job.duration_sec,
    recordingMbid: job.recording_mbid,
  });
  if (!probe.ok) {
    const reason = probe.reason ?? "needs_review";
    if (reason.startsWith("corrupt")) {
      moveToQuarantine(staged, config.QUARANTINE_DIR);
    } else {
      addReview(db, {
        path: staged,
        suggested_mbid: job.recording_mbid,
        title: job.title,
        artist: job.artist,
        album: job.album,
        duration_sec: probe.durationSec,
        reason,
      });
    }
    updateJob(db, jobId, { status: "failed", error: reason });
    addEvent(db, {
      job_id: jobId,
      recording_mbid: job.recording_mbid,
      type: "validate_fail",
      message: reason,
    });
    return null;
  }

  const dest = promoteToLibrary({
    sourcePath: staged,
    libraryPath: config.LIBRARY_PATH,
    artist: job.artist || probe.artist || "Unknown",
    album: job.album || probe.album || "Unknown",
    title: job.title || probe.title || job.recording_mbid,
  });
  const st = statSync(dest);
  const recording = await mb.getRecording(job.recording_mbid).catch(() => null);
  upsertTrack(db, {
    path: dest,
    recording_mbid: job.recording_mbid,
    release_mbid: job.release_mbid,
    title: job.title || probe.title,
    artist: job.artist || probe.artist,
    artist_mbid: recording?.artistMbid ?? null,
    album: job.album || probe.album,
    duration_sec: probe.durationSec,
    format: probe.format,
    bitrate: probe.bitrate,
    size: st.size,
    mtime_ms: st.mtimeMs,
    status: "ready",
  });
  updateJob(db, jobId, {
    status: "ready",
    progress: 1,
    stream_url: `/api/media/${job.recording_mbid}`,
    error: null,
  });
  addEvent(db, {
    job_id: jobId,
    recording_mbid: job.recording_mbid,
    type: "ready",
    message: dest,
  });
  return job;
}
