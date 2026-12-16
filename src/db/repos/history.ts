import type { Db } from "../client.js";
import type { TrackRow } from "./tracks.js";

const KEEP_ROWS = 5000;

export function addPlay(db: Db, recordingMbid: string): void {
  db.prepare("INSERT INTO play_history (recording_mbid) VALUES (?)").run(recordingMbid);
  db.prepare(
    `DELETE FROM play_history
     WHERE id <= (SELECT MAX(id) FROM play_history) - ?`,
  ).run(KEEP_ROWS);
}

/** Owned tracks, most recently played first, one row per recording. */
export function recentlyPlayed(db: Db, limit = 20): TrackRow[] {
  return db
    .prepare(
      `SELECT t.* FROM tracks t
       JOIN (
         SELECT recording_mbid, MAX(id) AS last_id
         FROM play_history GROUP BY recording_mbid
       ) h ON h.recording_mbid = t.recording_mbid
       WHERE t.status = 'ready'
       ORDER BY h.last_id DESC LIMIT ?`,
    )
    .all(limit) as TrackRow[];
}
