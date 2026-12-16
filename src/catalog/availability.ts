import type { Db } from "../db/client.js";
import { findByMbid } from "../db/repos/tracks.js";
import { findActiveByMbid } from "../db/repos/jobs.js";

export type Availability = "owned" | "missing" | "downloading" | "queued" | "failed";

export function availabilityFor(db: Db, recordingMbid: string): {
  availability: Availability;
  jobId?: string;
} {
  const track = findByMbid(db, recordingMbid);
  if (track) return { availability: "owned" };

  const active = findActiveByMbid(db, recordingMbid);
  if (active) {
    if (active.status === "queued") return { availability: "queued", jobId: active.id };
    return { availability: "downloading", jobId: active.id };
  }

  const failed = db
    .prepare(
      `SELECT id FROM jobs WHERE recording_mbid = ? AND status = 'failed'
       ORDER BY updated_at DESC LIMIT 1`,
    )
    .get(recordingMbid) as { id: string } | undefined;
  if (failed) return { availability: "failed", jobId: failed.id };

  return { availability: "missing" };
}

export function enrichTrack(
  db: Db,
  track: {
    recordingMbid: string;
    title: string;
    artistName: string;
    artistMbid?: string | null;
    releaseMbid?: string | null;
    releaseGroupMbid?: string | null;
    coverUrl?: string | null;
    durationSec?: number | null;
  },
) {
  const av = availabilityFor(db, track.recordingMbid);
  return {
    recordingMbid: track.recordingMbid,
    title: track.title,
    artistName: track.artistName,
    artistMbid: track.artistMbid ?? null,
    releaseMbid: track.releaseMbid ?? null,
    releaseGroupMbid: track.releaseGroupMbid ?? null,
    coverUrl: track.coverUrl ?? null,
    durationSec: track.durationSec ?? null,
    availability: av.availability,
    jobId: av.jobId ?? null,
  };
}

export function albumAvailability(
  ownedCount: number,
  trackCount: number,
): "owned" | "partial" | "missing" {
  if (trackCount <= 0) return "missing";
  if (ownedCount >= trackCount) return "owned";
  if (ownedCount > 0) return "partial";
  return "missing";
}
