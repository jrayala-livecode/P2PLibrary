import type { Db } from "../client.js";

export function addEvent(
  db: Db,
  event: { job_id?: string | null; recording_mbid?: string | null; type: string; message: string },
): void {
  db.prepare(
    `INSERT INTO events (job_id, recording_mbid, type, message) VALUES (?, ?, ?, ?)`,
  ).run(event.job_id ?? null, event.recording_mbid ?? null, event.type, event.message);
}

export function recentEvents(db: Db, limit = 50) {
  return db
    .prepare("SELECT * FROM events ORDER BY id DESC LIMIT ?")
    .all(limit) as Array<{
    id: number;
    job_id: string | null;
    recording_mbid: string | null;
    type: string;
    message: string;
    created_at: string;
  }>;
}
