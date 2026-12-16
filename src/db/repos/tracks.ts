import type { Db } from "../client.js";

export type TrackRow = {
  id: number;
  recording_mbid: string | null;
  release_mbid: string | null;
  path: string;
  title: string | null;
  artist: string | null;
  album: string | null;
  duration_sec: number | null;
  format: string | null;
  bitrate: number | null;
  size: number | null;
  mtime_ms: number | null;
  status: string;
};

export function findByMbid(db: Db, mbid: string): TrackRow | undefined {
  return db
    .prepare("SELECT * FROM tracks WHERE recording_mbid = ? AND status = 'ready'")
    .get(mbid) as TrackRow | undefined;
}

export function findByPath(db: Db, path: string): TrackRow | undefined {
  return db.prepare("SELECT * FROM tracks WHERE path = ?").get(path) as TrackRow | undefined;
}

export function listTracks(db: Db, limit = 200): TrackRow[] {
  return db
    .prepare("SELECT * FROM tracks WHERE status = 'ready' ORDER BY artist, album, title LIMIT ?")
    .all(limit) as TrackRow[];
}

export function upsertTrack(
  db: Db,
  track: {
    recording_mbid?: string | null;
    release_mbid?: string | null;
    path: string;
    title?: string | null;
    artist?: string | null;
    album?: string | null;
    duration_sec?: number | null;
    format?: string | null;
    bitrate?: number | null;
    size?: number | null;
    mtime_ms?: number | null;
    status?: string;
  },
): void {
  db.prepare(
    `INSERT INTO tracks (
      recording_mbid, release_mbid, path, title, artist, album,
      duration_sec, format, bitrate, size, mtime_ms, status, updated_at
    ) VALUES (
      @recording_mbid, @release_mbid, @path, @title, @artist, @album,
      @duration_sec, @format, @bitrate, @size, @mtime_ms, @status, datetime('now')
    )
    ON CONFLICT(path) DO UPDATE SET
      recording_mbid = COALESCE(excluded.recording_mbid, tracks.recording_mbid),
      release_mbid = COALESCE(excluded.release_mbid, tracks.release_mbid),
      title = excluded.title,
      artist = excluded.artist,
      album = excluded.album,
      duration_sec = excluded.duration_sec,
      format = excluded.format,
      bitrate = excluded.bitrate,
      size = excluded.size,
      mtime_ms = excluded.mtime_ms,
      status = excluded.status,
      updated_at = datetime('now')`,
  ).run({
    recording_mbid: track.recording_mbid ?? null,
    release_mbid: track.release_mbid ?? null,
    path: track.path,
    title: track.title ?? null,
    artist: track.artist ?? null,
    album: track.album ?? null,
    duration_sec: track.duration_sec ?? null,
    format: track.format ?? null,
    bitrate: track.bitrate ?? null,
    size: track.size ?? null,
    mtime_ms: track.mtime_ms ?? null,
    status: track.status ?? "ready",
  });
}

export function ownedMbids(db: Db, mbids: string[]): Set<string> {
  if (mbids.length === 0) return new Set();
  const placeholders = mbids.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT recording_mbid FROM tracks
       WHERE status = 'ready' AND recording_mbid IN (${placeholders})`,
    )
    .all(...mbids) as { recording_mbid: string }[];
  return new Set(rows.map((r) => r.recording_mbid));
}
