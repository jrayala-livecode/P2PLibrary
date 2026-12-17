import type { Db } from "../client.js";
import type { TrackRow } from "./tracks.js";

export type Page<T> = { total: number; offset: number; items: T[] };
export type TrackSort = "added" | "title" | "artist" | "album" | "random";
export type AlbumSort = "added" | "title" | "artist";
export type PageQuery<S> = { offset?: number; limit?: number; sort?: S; q?: string };

export type AlbumRow = {
  release_mbid: string | null;
  album_title: string | null;
  artist_name: string | null;
  artist_mbid: string | null;
  track_count: number;
  added: string;
};

export type ArtistRow = {
  artist_name: string;
  artist_mbid: string | null;
  track_count: number;
  album_count: number;
};

const OWNED = "status = 'ready' AND recording_mbid IS NOT NULL";
const ALBUM_GROUP = "COALESCE(release_mbid, COALESCE(artist, '') || char(31) || COALESCE(album, ''))";
const ARTIST_NAME = "COALESCE(artist, 'Unknown')";

const TRACK_ORDER: Record<TrackSort, string> = {
  added: "created_at DESC, id DESC",
  title: "title COLLATE NOCASE, artist COLLATE NOCASE, id",
  artist: "artist COLLATE NOCASE, album COLLATE NOCASE, title COLLATE NOCASE, id",
  album: "album COLLATE NOCASE, artist COLLATE NOCASE, title COLLATE NOCASE, id",
  random: "RANDOM()",
};

const ALBUM_ORDER: Record<AlbumSort, string> = {
  added: "added DESC, album_title COLLATE NOCASE",
  title: "album_title COLLATE NOCASE, artist_name COLLATE NOCASE",
  artist: "artist_name COLLATE NOCASE, album_title COLLATE NOCASE",
};

function likeFilter(q: string | undefined, columns: string[]): { sql: string; args: string[] } {
  const term = q?.trim();
  if (!term) return { sql: "", args: [] };
  const pattern = `%${term.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
  return {
    sql: ` AND (${columns.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(" OR ")})`,
    args: columns.map(() => pattern),
  };
}

function window(q: PageQuery<unknown>) {
  return { offset: Math.max(0, q.offset ?? 0), limit: Math.max(1, Math.min(200, q.limit ?? 100)) };
}

export function pageTracks(db: Db, query: PageQuery<TrackSort> = {}): Page<TrackRow> {
  const { offset, limit } = window(query);
  const filter = likeFilter(query.q, ["title", "artist", "album"]);
  const order = TRACK_ORDER[query.sort ?? "added"] ?? TRACK_ORDER.added;
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM tracks WHERE ${OWNED}${filter.sql}`)
    .get(...filter.args) as { c: number };
  const items = db
    .prepare(`SELECT * FROM tracks WHERE ${OWNED}${filter.sql} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...filter.args, limit, offset) as TrackRow[];
  return { total: total.c, offset, items };
}

export function pageAlbums(db: Db, query: PageQuery<AlbumSort> = {}): Page<AlbumRow> {
  const { offset, limit } = window(query);
  const filter = likeFilter(query.q, ["album", "artist"]);
  const order = ALBUM_ORDER[query.sort ?? "added"] ?? ALBUM_ORDER.added;
  const grouped = `FROM tracks WHERE ${OWNED}${filter.sql} GROUP BY ${ALBUM_GROUP}`;
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM (SELECT 1 ${grouped})`)
    .get(...filter.args) as { c: number };
  const items = db
    .prepare(
      `SELECT MAX(release_mbid) AS release_mbid, MIN(album) AS album_title,
              MIN(artist) AS artist_name, MAX(artist_mbid) AS artist_mbid,
              COUNT(*) AS track_count, MAX(created_at) AS added
       ${grouped} ORDER BY ${order} LIMIT ? OFFSET ?`,
    )
    .all(...filter.args, limit, offset) as AlbumRow[];
  return { total: total.c, offset, items };
}

export function pageArtists(db: Db, query: PageQuery<never> = {}): Page<ArtistRow> {
  const { offset, limit } = window(query);
  const filter = likeFilter(query.q, ["artist"]);
  const grouped = `FROM tracks WHERE ${OWNED}${filter.sql} GROUP BY ${ARTIST_NAME} COLLATE NOCASE`;
  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM (SELECT 1 ${grouped})`)
    .get(...filter.args) as { c: number };
  const items = db
    .prepare(
      `SELECT MIN(${ARTIST_NAME}) AS artist_name, MAX(artist_mbid) AS artist_mbid,
              COUNT(*) AS track_count,
              COUNT(DISTINCT COALESCE(release_mbid, album)) AS album_count
       ${grouped} ORDER BY artist_name COLLATE NOCASE LIMIT ? OFFSET ?`,
    )
    .all(...filter.args, limit, offset) as ArtistRow[];
  return { total: total.c, offset, items };
}

/** A few artists from the library, in a random order, for discovery seeds. */
export function randomArtists(db: Db, limit = 8): ArtistRow[] {
  return db
    .prepare(
      `SELECT MIN(${ARTIST_NAME}) AS artist_name, MAX(artist_mbid) AS artist_mbid,
              COUNT(*) AS track_count,
              COUNT(DISTINCT COALESCE(release_mbid, album)) AS album_count
       FROM tracks WHERE ${OWNED} AND ${ARTIST_NAME} != ''
       GROUP BY ${ARTIST_NAME} COLLATE NOCASE
       ORDER BY RANDOM() LIMIT ?`,
    )
    .all(limit) as ArtistRow[];
}

/** Every artist name in list order; small enough to scan for the jump bar. */
export function artistNames(db: Db): string[] {
  const rows = db
    .prepare(
      `SELECT MIN(${ARTIST_NAME}) AS artist_name FROM tracks WHERE ${OWNED}
       GROUP BY ${ARTIST_NAME} COLLATE NOCASE ORDER BY artist_name COLLATE NOCASE`,
    )
    .all() as { artist_name: string }[];
  return rows.map((r) => r.artist_name);
}

export function tracksByRelease(db: Db, releaseMbid: string): TrackRow[] {
  return db
    .prepare(`SELECT * FROM tracks WHERE ${OWNED} AND release_mbid = ? ORDER BY path`)
    .all(releaseMbid) as TrackRow[];
}

/** Tracks of an album that has no release MBID, matched by tag values. */
export function tracksByAlbumTags(db: Db, artist: string, album: string): TrackRow[] {
  return db
    .prepare(
      `SELECT * FROM tracks WHERE ${OWNED} AND release_mbid IS NULL
         AND COALESCE(artist, '') = ? AND COALESCE(album, '') = ? ORDER BY path`,
    )
    .all(artist, album) as TrackRow[];
}

/** Owned track counts per album title for one artist, keyed by lowercased title. */
export function ownedAlbumCounts(db: Db, artistMbid: string, artistName: string): Map<string, number> {
  const rows = db
    .prepare(
      `SELECT LOWER(album) AS title, COUNT(*) AS c FROM tracks
       WHERE ${OWNED} AND album IS NOT NULL
         AND (artist_mbid = ? OR artist = ? COLLATE NOCASE)
       GROUP BY LOWER(album)`,
    )
    .all(artistMbid, artistName) as { title: string; c: number }[];
  return new Map(rows.map((r) => [r.title, r.c]));
}

export function libraryCounts(db: Db): { tracks: number; albums: number; artists: number } {
  const tracks = db.prepare(`SELECT COUNT(*) AS c FROM tracks WHERE ${OWNED}`).get() as { c: number };
  return {
    tracks: tracks.c,
    albums: pageAlbums(db, { limit: 1 }).total,
    artists: pageArtists(db, { limit: 1 }).total,
  };
}
