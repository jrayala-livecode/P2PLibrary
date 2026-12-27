import type { Db } from "../client.js";
import { getSetting, setSetting } from "./settings.js";
import { isRadioMode, type RadioMode } from "../../radio/pick.js";

export type RadioSlot = "owned" | "download";

export type RadioRow = {
  position: number;
  recording_mbid: string;
  release_mbid: string | null;
  title: string | null;
  artist_name: string | null;
  artist_mbid: string | null;
  album_title: string | null;
  duration_sec: number | null;
  slot: RadioSlot;
};

export type RadioInput = Omit<RadioRow, "position">;

const MODE_KEY = "radio_mode";
const TAG_TTL_MS = 14 * 864e5;

export function radioMode(db: Db): RadioMode {
  const raw = getSetting(db, MODE_KEY) ?? "basic";
  return isRadioMode(raw) ? raw : "basic";
}

export function setRadioMode(db: Db, mode: RadioMode): void {
  setSetting(db, MODE_KEY, mode);
}

export function listRadio(db: Db): RadioRow[] {
  return db.prepare("SELECT * FROM radio_tracks ORDER BY position").all() as RadioRow[];
}

export function replaceRadio(db: Db, rows: RadioInput[]): void {
  db.transaction(() => {
    db.prepare("DELETE FROM radio_tracks").run();
    const insert = db.prepare(
      `INSERT INTO radio_tracks
         (position, recording_mbid, release_mbid, title, artist_name, artist_mbid, album_title, duration_sec, slot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    rows.forEach((row, i) =>
      insert.run(
        i,
        row.recording_mbid,
        row.release_mbid,
        row.title,
        row.artist_name,
        row.artist_mbid,
        row.album_title,
        row.duration_sec,
        row.slot,
      ),
    );
  })();
}

export type CachedTags = { tags: string[]; listeners: number | null };

export function readTags(db: Db, key: string): CachedTags | null {
  const row = db
    .prepare("SELECT tags_json, listeners, fetched_at FROM artist_tags WHERE artist_key = ?")
    .get(key) as { tags_json: string; listeners: number | null; fetched_at: number } | undefined;
  if (!row || Date.now() - row.fetched_at > TAG_TTL_MS) return null;
  try {
    return { tags: JSON.parse(row.tags_json) as string[], listeners: row.listeners };
  } catch {
    return null;
  }
}

export function writeTags(db: Db, key: string, tags: string[], listeners: number | null): void {
  db.prepare(
    `INSERT INTO artist_tags (artist_key, tags_json, listeners, fetched_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(artist_key) DO UPDATE SET
       tags_json = excluded.tags_json, listeners = excluded.listeners, fetched_at = excluded.fetched_at`,
  ).run(key, JSON.stringify(tags), listeners, Date.now());
}
