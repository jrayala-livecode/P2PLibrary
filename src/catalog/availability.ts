import type { Db } from "../db/client.js";
import { ownedMbids } from "../db/repos/tracks.js";
import { jobsForMbids } from "../db/repos/jobs.js";
import {
  releaseCoverUrl,
  releaseGroupCoverUrl,
  type AlbumAvailability,
  type Availability,
  type TrackItem,
} from "./items.js";

export type { Availability } from "./items.js";

export type AvailabilityInfo = {
  availability: Availability;
  jobId: string | null;
  progress: number | null;
};

export type TrackInput = {
  recordingMbid: string;
  title: string;
  artistName: string;
  artistMbid?: string | null;
  releaseMbid?: string | null;
  releaseGroupMbid?: string | null;
  albumTitle?: string | null;
  coverUrl?: string | null;
  durationSec?: number | null;
};

const MISSING: AvailabilityInfo = { availability: "missing", jobId: null, progress: null };

/** Two queries for the whole page: owned tracks, then jobs for the rest. */
export function availabilityForMany(db: Db, mbids: string[]): Map<string, AvailabilityInfo> {
  const unique = [...new Set(mbids)];
  const out = new Map<string, AvailabilityInfo>();
  const owned = ownedMbids(db, unique);
  for (const id of owned) out.set(id, { availability: "owned", jobId: null, progress: null });

  const rest = unique.filter((id) => !owned.has(id));
  for (const job of jobsForMbids(db, rest)) {
    const prev = out.get(job.recording_mbid);
    if (job.status === "failed") {
      // A failed job never hides one that is still running.
      if (!prev || prev.availability === "failed") {
        out.set(job.recording_mbid, { availability: "failed", jobId: job.id, progress: null });
      }
      continue;
    }
    out.set(job.recording_mbid, {
      availability: job.status === "queued" ? "queued" : "downloading",
      jobId: job.id,
      progress: job.progress,
    });
  }
  return out;
}

export function availabilityFor(db: Db, recordingMbid: string): AvailabilityInfo {
  return availabilityForMany(db, [recordingMbid]).get(recordingMbid) ?? MISSING;
}

export function enrichTracks(db: Db, tracks: TrackInput[]): TrackItem[] {
  const info = availabilityForMany(
    db,
    tracks.map((t) => t.recordingMbid),
  );
  return tracks.map((t) => {
    const av = info.get(t.recordingMbid) ?? MISSING;
    return {
      recordingMbid: t.recordingMbid,
      title: t.title,
      artistName: t.artistName,
      artistMbid: t.artistMbid ?? null,
      releaseMbid: t.releaseMbid ?? null,
      releaseGroupMbid: t.releaseGroupMbid ?? null,
      albumTitle: t.albumTitle ?? null,
      coverUrl:
        t.coverUrl !== undefined
          ? t.coverUrl
          : (releaseCoverUrl(t.releaseMbid) ?? releaseGroupCoverUrl(t.releaseGroupMbid)),
      durationSec: t.durationSec ?? null,
      ...av,
    };
  });
}

export function enrichTrack(db: Db, track: TrackInput): TrackItem {
  return enrichTracks(db, [track])[0];
}

export function albumAvailability(ownedCount: number, trackCount: number): AlbumAvailability {
  if (trackCount <= 0) return "missing";
  if (ownedCount >= trackCount) return "owned";
  if (ownedCount > 0) return "partial";
  return "missing";
}
