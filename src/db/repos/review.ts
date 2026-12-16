import type { Db } from "../client.js";

export type ReviewRow = {
  id: number;
  path: string;
  suggested_mbid: string | null;
  title: string | null;
  artist: string | null;
  album: string | null;
  duration_sec: number | null;
  reason: string;
  created_at: string;
};

export function addReview(
  db: Db,
  item: {
    path: string;
    suggested_mbid?: string | null;
    title?: string | null;
    artist?: string | null;
    album?: string | null;
    duration_sec?: number | null;
    reason: string;
  },
): void {
  db.prepare(
    `INSERT INTO review_items (path, suggested_mbid, title, artist, album, duration_sec, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    item.path,
    item.suggested_mbid ?? null,
    item.title ?? null,
    item.artist ?? null,
    item.album ?? null,
    item.duration_sec ?? null,
    item.reason,
  );
}

export function listReview(db: Db): ReviewRow[] {
  return db
    .prepare("SELECT * FROM review_items ORDER BY id DESC")
    .all() as ReviewRow[];
}

export function getReview(db: Db, id: number): ReviewRow | undefined {
  return db.prepare("SELECT * FROM review_items WHERE id = ?").get(id) as ReviewRow | undefined;
}

export function deleteReview(db: Db, id: number): void {
  db.prepare("DELETE FROM review_items WHERE id = ?").run(id);
}
