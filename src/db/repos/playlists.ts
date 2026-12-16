import { randomUUID } from "node:crypto";
import type { Db } from "../client.js";

export type PlaylistRow = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type PlaylistTrackRow = {
  playlist_id: string;
  recording_mbid: string;
  release_mbid: string | null;
  title: string | null;
  artist_name: string | null;
  artist_mbid: string | null;
  duration_sec: number | null;
  position: number;
};

export type PlaylistSummaryRow = PlaylistRow & {
  track_count: number;
  cover_release_mbid: string | null;
};

/** Playlist entry joined with the owned track, when there is one. */
export type PlaylistEntryRow = PlaylistTrackRow & {
  owned_duration_sec: number | null;
  owned_album: string | null;
  owned_artist_mbid: string | null;
  owned_release_mbid: string | null;
};

export function listPlaylists(db: Db): PlaylistRow[] {
  return db
    .prepare("SELECT * FROM playlists ORDER BY updated_at DESC")
    .all() as PlaylistRow[];
}

export function getPlaylist(db: Db, id: string): PlaylistRow | undefined {
  return db.prepare("SELECT * FROM playlists WHERE id = ?").get(id) as PlaylistRow | undefined;
}

export function createPlaylist(db: Db, name: string, description?: string | null): PlaylistRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO playlists (id, name, description) VALUES (?, ?, ?)`,
  ).run(id, name.trim() || "New playlist", description ?? null);
  return getPlaylist(db, id)!;
}

export function updatePlaylist(
  db: Db,
  id: string,
  patch: { name?: string; description?: string | null },
): PlaylistRow | undefined {
  const cur = getPlaylist(db, id);
  if (!cur) return undefined;
  db.prepare(
    `UPDATE playlists SET name = ?, description = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(patch.name ?? cur.name, patch.description === undefined ? cur.description : patch.description, id);
  return getPlaylist(db, id);
}

export function deletePlaylist(db: Db, id: string): void {
  db.prepare("DELETE FROM playlist_tracks WHERE playlist_id = ?").run(id);
  db.prepare("DELETE FROM playlists WHERE id = ?").run(id);
}

export function listPlaylistTracks(db: Db, playlistId: string): PlaylistTrackRow[] {
  return db
    .prepare(
      `SELECT * FROM playlist_tracks WHERE playlist_id = ? ORDER BY position ASC`,
    )
    .all(playlistId) as PlaylistTrackRow[];
}

export type PlaylistTrackInput = {
  recordingMbid: string;
  releaseMbid?: string | null;
  title?: string | null;
  artistName?: string | null;
  artistMbid?: string | null;
  durationSec?: number | null;
};

/** Appends tracks in order in one transaction; ones already in the playlist are skipped. */
export function addPlaylistTracks(
  db: Db,
  playlistId: string,
  tracks: PlaylistTrackInput[],
): { added: number; skipped: number } {
  let added = 0;
  db.transaction(() => {
    for (const track of tracks) if (addPlaylistTrack(db, playlistId, track)) added += 1;
  })();
  return { added, skipped: tracks.length - added };
}

export function addPlaylistTrack(
  db: Db,
  playlistId: string,
  track: {
    recordingMbid: string;
    releaseMbid?: string | null;
    title?: string | null;
    artistName?: string | null;
    artistMbid?: string | null;
    durationSec?: number | null;
  },
): boolean {
  const existing = db
    .prepare(
      `SELECT recording_mbid FROM playlist_tracks WHERE playlist_id = ? AND recording_mbid = ?`,
    )
    .get(playlistId, track.recordingMbid);
  if (existing) return false;
  const max = db
    .prepare(`SELECT COALESCE(MAX(position), -1) AS m FROM playlist_tracks WHERE playlist_id = ?`)
    .get(playlistId) as { m: number };
  db.prepare(
    `INSERT INTO playlist_tracks
       (playlist_id, recording_mbid, release_mbid, title, artist_name, artist_mbid, duration_sec, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    playlistId,
    track.recordingMbid,
    track.releaseMbid ?? null,
    track.title ?? null,
    track.artistName ?? null,
    track.artistMbid ?? null,
    track.durationSec ?? null,
    max.m + 1,
  );
  db.prepare(`UPDATE playlists SET updated_at = datetime('now') WHERE id = ?`).run(playlistId);
  return true;
}

export function removePlaylistTrack(db: Db, playlistId: string, recordingMbid: string): void {
  db.prepare(
    `DELETE FROM playlist_tracks WHERE playlist_id = ? AND recording_mbid = ?`,
  ).run(playlistId, recordingMbid);
  const rest = listPlaylistTracks(db, playlistId).map((r) => r.recording_mbid);
  reorderPlaylistTracks(db, playlistId, rest);
}

export function reorderPlaylistTracks(db: Db, playlistId: string, recordingMbids: string[]): void {
  const set = db.prepare(
    `UPDATE playlist_tracks SET position = ? WHERE playlist_id = ? AND recording_mbid = ?`,
  );
  db.transaction(() => {
    recordingMbids.forEach((mbid, i) => set.run(i, playlistId, mbid));
  })();
  db.prepare(`UPDATE playlists SET updated_at = datetime('now') WHERE id = ?`).run(playlistId);
}

/** Moves one entry to `toIndex`, shifting the others; false when it is not in the playlist. */
export function movePlaylistTrack(
  db: Db,
  playlistId: string,
  recordingMbid: string,
  toIndex: number,
): boolean {
  const order = listPlaylistTracks(db, playlistId).map((r) => r.recording_mbid);
  const from = order.indexOf(recordingMbid);
  if (from < 0) return false;
  order.splice(from, 1);
  order.splice(Math.max(0, Math.min(order.length, toIndex)), 0, recordingMbid);
  reorderPlaylistTracks(db, playlistId, order);
  return true;
}

export function listPlaylistSummaries(db: Db): PlaylistSummaryRow[] {
  return db
    .prepare(
      `SELECT p.*,
         (SELECT COUNT(*) FROM playlist_tracks t WHERE t.playlist_id = p.id) AS track_count,
         (SELECT t.release_mbid FROM playlist_tracks t
           WHERE t.playlist_id = p.id AND t.release_mbid IS NOT NULL
           ORDER BY t.position LIMIT 1) AS cover_release_mbid
       FROM playlists p ORDER BY p.updated_at DESC, p.rowid DESC`,
    )
    .all() as PlaylistSummaryRow[];
}

export function pagePlaylistTracks(
  db: Db,
  playlistId: string,
  offset: number,
  limit: number,
): PlaylistEntryRow[] {
  return db
    .prepare(
      `SELECT p.*, t.duration_sec AS owned_duration_sec, t.album AS owned_album,
              t.artist_mbid AS owned_artist_mbid, t.release_mbid AS owned_release_mbid
       FROM playlist_tracks p
       LEFT JOIN tracks t ON t.recording_mbid = p.recording_mbid AND t.status = 'ready'
       WHERE p.playlist_id = ? ORDER BY p.position ASC LIMIT ? OFFSET ?`,
    )
    .all(playlistId, limit, offset) as PlaylistEntryRow[];
}

export function playlistTrackCount(db: Db, playlistId: string): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS c FROM playlist_tracks WHERE playlist_id = ?`)
    .get(playlistId) as { c: number };
  return row.c;
}
