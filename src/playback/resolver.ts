import { randomUUID } from "node:crypto";
import type { Db } from "../db/client.js";
import { findActiveByMbid, getJob, insertJob } from "../db/repos/jobs.js";
import { findByMbid } from "../db/repos/tracks.js";
import { addEvent } from "../db/repos/events.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";

export type PlayResult =
  | { status: "ready"; streamUrl: string; jobId?: string }
  | { status: "downloading" | "queued" | "searching" | "validating"; jobId: string; streamUrl?: string }
  | { status: "failed"; jobId?: string; error: string };

export async function resolvePlay(
  db: Db,
  mb: MusicBrainzClient,
  input: { recordingMbid: string; releaseMbid?: string | null; priority?: number },
): Promise<PlayResult> {
  const local = findByMbid(db, input.recordingMbid);
  if (local) {
    return { status: "ready", streamUrl: `/api/media/${input.recordingMbid}` };
  }

  const active = findActiveByMbid(db, input.recordingMbid);
  if (active) {
    return {
      status: active.status as PlayResult["status"] & string as any,
      jobId: active.id,
      streamUrl: active.stream_url ?? undefined,
    };
  }

  const readyJob = db
    .prepare(
      `SELECT * FROM jobs WHERE recording_mbid = ? AND status = 'ready' ORDER BY updated_at DESC LIMIT 1`,
    )
    .get(input.recordingMbid) as { id: string; stream_url: string | null } | undefined;
  if (readyJob?.stream_url) {
    return { status: "ready", streamUrl: readyJob.stream_url, jobId: readyJob.id };
  }

  const recording = await mb.getRecording(input.recordingMbid);
  const id = randomUUID();
  insertJob(db, {
    id,
    recording_mbid: input.recordingMbid,
    release_mbid: input.releaseMbid ?? recording?.releaseId ?? null,
    title: recording?.title ?? null,
    artist: recording?.artist ?? null,
    album: recording?.releaseTitle ?? null,
    duration_sec: recording?.length ?? null,
    priority: input.priority ?? 10,
    status: "queued",
  });
  addEvent(db, {
    job_id: id,
    recording_mbid: input.recordingMbid,
    type: "enqueued",
    message: "queued for download",
  });
  return { status: "queued", jobId: id };
}

export function getJobStatus(db: Db, jobId: string): PlayResult {
  const job = getJob(db, jobId);
  if (!job) return { status: "failed", error: "job_not_found" };
  if (job.status === "ready" && job.stream_url) {
    return { status: "ready", streamUrl: job.stream_url, jobId: job.id };
  }
  if (job.status === "failed") {
    return { status: "failed", jobId: job.id, error: job.error ?? "failed" };
  }
  return {
    status: job.status as any,
    jobId: job.id,
    streamUrl: job.stream_url ?? undefined,
  };
}
