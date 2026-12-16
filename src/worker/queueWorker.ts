import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type { Db } from "../db/client.js";
import type { AppConfig } from "../config.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import type { SlskdClient } from "../download/slskdClient.js";
import { rankCandidates } from "../download/ranker.js";
import { getJsonSetting } from "../db/repos/settings.js";
import { findByMbid, ownedMbids, upsertTrack } from "../db/repos/tracks.js";
import {
  findActiveByMbid,
  getJob,
  insertJob,
  listQueued,
  updateJob,
} from "../db/repos/jobs.js";
import { addEvent } from "../db/repos/events.js";
import { addReview } from "../db/repos/review.js";
import { probeFile } from "../validate/probe.js";
import { moveToQuarantine, promoteToLibrary, stagingPathFor } from "../validate/promote.js";
import { randomUUID } from "node:crypto";

type ActiveDownload = {
  jobId: string;
  username: string;
  filename: string;
  transferId?: string;
  startedAt: number;
  lastProgress: number;
  lastProgressAt: number;
};

export class QueueWorker {
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private active = new Map<string, ActiveDownload>();

  constructor(
    private readonly db: Db,
    private readonly config: AppConfig,
    private readonly slskd: SlskdClient,
    private readonly mb: MusicBrainzClient,
  ) {}

  start(intervalMs = 2000) {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), intervalMs);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.pollActive();
      await this.kickNext();
    } finally {
      this.busy = false;
    }
  }

  private formats() {
    return getJsonSetting(this.db, "formats", this.config.formats);
  }

  private minBitrate() {
    return getJsonSetting(this.db, "minBitrate", this.config.minBitrate);
  }

  private async kickNext() {
    const jobs = listQueued(this.db).filter((j) => j.status === "queued");
    if (jobs.length === 0) return;
    if ([...this.active.values()].length >= 2) return;
    const job = jobs[0];
    await this.processJob(job.id);
  }

  private async processJob(jobId: string) {
    const job = getJob(this.db, jobId);
    if (!job || job.status !== "queued") return;
    if (findByMbid(this.db, job.recording_mbid)) {
      updateJob(this.db, jobId, {
        status: "ready",
        progress: 1,
        stream_url: `/api/media/${job.recording_mbid}`,
      });
      return;
    }

    updateJob(this.db, jobId, { status: "searching", progress: 0.05 });
    addEvent(this.db, {
      job_id: jobId,
      recording_mbid: job.recording_mbid,
      type: "search",
      message: "searching slskd",
    });

    const query = [job.artist, job.album, job.title].filter(Boolean).join(" ");
    try {
      const { candidates } = await this.slskd.search(query || job.title || job.recording_mbid);
      const ranked = rankCandidates(candidates, {
        formats: this.formats(),
        minBitrate: this.minBitrate(),
        expectedDurationSec: job.duration_sec,
      });
      const attempt = job.attempt;
      const pick = ranked[attempt];
      if (!pick) {
        updateJob(this.db, jobId, {
          status: "failed",
          error: "no_candidates",
          progress: 1,
        });
        return;
      }
      await this.slskd.download(pick.username, pick.filename, pick.size);
      updateJob(this.db, jobId, {
        status: "downloading",
        progress: 0.1,
        attempt: attempt + 1,
      });
      this.active.set(jobId, {
        jobId,
        username: pick.username,
        filename: pick.filename,
        startedAt: Date.now(),
        lastProgress: 0,
        lastProgressAt: Date.now(),
      });
    } catch (err) {
      updateJob(this.db, jobId, {
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  private findCompletedFile(remoteFilename: string): string | null {
    const base = basename(remoteFilename.replace(/\\/g, "/"));
    const roots = [this.config.SLSKD_COMPLETED_PATH, this.config.STAGING_DIR];
    for (const root of roots) {
      if (!existsSync(root)) continue;
      const hit = this.findFileRecursive(root, base);
      if (hit) return hit;
    }
    return null;
  }

  private findFileRecursive(dir: string, name: string, depth = 0): string | null {
    if (depth > 6) return null;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isFile() && entry.name === name) return p;
      if (entry.isDirectory()) {
        const hit = this.findFileRecursive(p, name, depth + 1);
        if (hit) return hit;
      }
    }
    return null;
  }

  private async pollActive() {
    if (this.active.size === 0) return;
    const downloads = await this.slskd.listDownloads();
    for (const [jobId, active] of this.active) {
      const job = getJob(this.db, jobId);
      if (!job) {
        this.active.delete(jobId);
        continue;
      }
      const match = downloads.find(
        (d) =>
          d.username === active.username &&
          (d.filename === active.filename ||
            basename(d.filename.replace(/\\/g, "/")) ===
              basename(active.filename.replace(/\\/g, "/"))),
      );
      const pct = match?.percentComplete ?? 0;
      if (pct > active.lastProgress) {
        active.lastProgress = pct;
        active.lastProgressAt = Date.now();
      }
      updateJob(this.db, jobId, {
        progress: Math.min(0.9, 0.1 + pct / 100 * 0.8),
      });

      const completed =
        match?.state?.toLowerCase().includes("complete") ||
        pct >= 100 ||
        this.findCompletedFile(active.filename);

      if (Date.now() - active.lastProgressAt > this.config.stuckTimeoutMs && !completed) {
        if (match) await this.slskd.cancel(active.username, match.id);
        this.active.delete(jobId);
        if (job.attempt < this.config.maxAttempts) {
          updateJob(this.db, jobId, { status: "queued", error: "stuck_retry" });
        } else {
          updateJob(this.db, jobId, { status: "failed", error: "stuck_timeout" });
        }
        continue;
      }

      if (!completed) continue;

      const source =
        typeof completed === "string"
          ? completed
          : this.findCompletedFile(active.filename);
      this.active.delete(jobId);
      if (!source || !existsSync(source)) {
        // Fake/test path: copy from fixture name into staging if present in STAGING
        const stagedGuess = stagingPathFor(this.config.STAGING_DIR, active.filename);
        if (existsSync(stagedGuess)) {
          await this.finishWithFile(jobId, stagedGuess);
        } else {
          updateJob(this.db, jobId, {
            status: "failed",
            error: "completed_file_missing",
          });
        }
        continue;
      }
      await this.finishWithFile(jobId, source);
    }
  }

  async finishWithFile(jobId: string, sourcePath: string) {
    const job = getJob(this.db, jobId);
    if (!job) return;
    updateJob(this.db, jobId, { status: "validating", progress: 0.95 });
    const staged = stagingPathFor(this.config.STAGING_DIR, `${job.recording_mbid}_${basename(sourcePath)}`);
    if (sourcePath !== staged) copyFileSync(sourcePath, staged);

    const probe = await probeFile(staged, { durationSec: job.duration_sec, recordingMbid: job.recording_mbid });
    if (!probe.ok) {
      if (probe.reason?.startsWith("corrupt")) {
        moveToQuarantine(staged, this.config.QUARANTINE_DIR);
        updateJob(this.db, jobId, { status: "failed", error: probe.reason });
      } else {
        addReview(this.db, {
          path: staged,
          suggested_mbid: job.recording_mbid,
          title: job.title,
          artist: job.artist,
          album: job.album,
          duration_sec: probe.durationSec,
          reason: probe.reason ?? "needs_review",
        });
        updateJob(this.db, jobId, { status: "failed", error: probe.reason ?? "needs_review" });
      }
      addEvent(this.db, {
        job_id: jobId,
        recording_mbid: job.recording_mbid,
        type: "validate_fail",
        message: probe.reason ?? "fail",
      });
      return;
    }

    const dest = promoteToLibrary({
      sourcePath: staged,
      libraryPath: this.config.LIBRARY_PATH,
      artist: job.artist || probe.artist || "Unknown",
      album: job.album || probe.album || "Unknown",
      title: job.title || probe.title || job.recording_mbid,
    });
    const st = statSync(dest);
    upsertTrack(this.db, {
      path: dest,
      recording_mbid: job.recording_mbid,
      release_mbid: job.release_mbid,
      title: job.title || probe.title,
      artist: job.artist || probe.artist,
      album: job.album || probe.album,
      duration_sec: probe.durationSec,
      format: probe.format,
      bitrate: probe.bitrate,
      size: st.size,
      mtime_ms: st.mtimeMs,
      status: "ready",
    });
    updateJob(this.db, jobId, {
      status: "ready",
      progress: 1,
      stream_url: `/api/media/${job.recording_mbid}`,
      error: null,
    });
    addEvent(this.db, {
      job_id: jobId,
      recording_mbid: job.recording_mbid,
      type: "ready",
      message: dest,
    });

    if (job.release_mbid) {
      await this.enqueueAlbumRemainder(job.release_mbid, job.recording_mbid);
    }
  }

  async enqueueAlbumRemainder(releaseMbid: string, exceptMbid: string) {
    try {
      const release = await this.mb.getRelease(releaseMbid);
      const mbids = release.tracks.map((t) => t.recordingMbid);
      const owned = ownedMbids(this.db, mbids);
      for (const t of release.tracks) {
        if (t.recordingMbid === exceptMbid) continue;
        if (owned.has(t.recordingMbid)) continue;
        if (findActiveByMbid(this.db, t.recordingMbid)) continue;
        const existingReady = findByMbid(this.db, t.recordingMbid);
        if (existingReady) continue;
        insertJob(this.db, {
          id: randomUUID(),
          recording_mbid: t.recordingMbid,
          release_mbid: releaseMbid,
          title: t.title,
          artist: release.artist,
          album: release.title,
          duration_sec: t.lengthSec,
          priority: 80,
          status: "queued",
        });
      }
    } catch (err) {
      addEvent(this.db, {
        recording_mbid: exceptMbid,
        type: "album_enqueue_error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
