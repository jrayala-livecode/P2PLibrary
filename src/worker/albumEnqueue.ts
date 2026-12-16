import { randomUUID } from "node:crypto";
import type { Db } from "../db/client.js";
import type { MbReleaseKind, MusicBrainzClient } from "../discovery/musicbrainz.js";
import { findActiveByMbid, insertJob } from "../db/repos/jobs.js";
import { ownedMbids } from "../db/repos/tracks.js";

/** Queues every track of a release that is neither owned nor already in flight. */
export async function enqueueReleaseTracks(
  db: Db,
  mb: MusicBrainzClient,
  releaseMbid: string,
  opts: { exceptMbid?: string; kind?: MbReleaseKind; priority?: number } = {},
): Promise<number> {
  const release = await mb.getRelease(releaseMbid, opts.kind);
  const owned = ownedMbids(
    db,
    release.tracks.map((t) => t.recordingMbid),
  );
  let queued = 0;
  for (const t of release.tracks) {
    if (t.recordingMbid === opts.exceptMbid) continue;
    if (owned.has(t.recordingMbid)) continue;
    if (findActiveByMbid(db, t.recordingMbid)) continue;
    insertJob(db, {
      id: randomUUID(),
      recording_mbid: t.recordingMbid,
      release_mbid: release.id,
      title: t.title,
      artist: release.artist,
      album: release.title,
      duration_sec: t.lengthSec,
      priority: opts.priority ?? 80,
      status: "queued",
    });
    queued += 1;
  }
  return queued;
}
