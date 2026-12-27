import type { Db } from "../db/client.js";
import type { TrackRow } from "../db/repos/tracks.js";
import { findByMbid } from "../db/repos/tracks.js";
import { recentlyPlayed } from "../db/repos/history.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import type { PickTrack } from "./pick.js";
import type { TagBook } from "./tags.js";

const OWNED_SCAN = 80;
const TAG_FETCH = 24;

export function ownedPool(db: Db): TrackRow[] {
  return db
    .prepare(
      `SELECT * FROM tracks
       WHERE status = 'ready' AND recording_mbid IS NOT NULL
       ORDER BY artist COLLATE NOCASE, title COLLATE NOCASE`,
    )
    .all() as TrackRow[];
}

export function seedTrack(
  db: Db,
  hint?: { recordingMbid?: string; artist?: string; title?: string },
): { recordingMbid: string; artist: string; title: string; artistMbid: string | null } | null {
  if (hint?.recordingMbid) {
    const row = findByMbid(db, hint.recordingMbid);
    if (row?.recording_mbid) {
      return {
        recordingMbid: row.recording_mbid,
        artist: row.artist ?? hint.artist ?? "Unknown",
        title: row.title ?? hint.title ?? "Untitled",
        artistMbid: row.artist_mbid,
      };
    }
    if (hint.artist && hint.title) {
      return {
        recordingMbid: hint.recordingMbid,
        artist: hint.artist,
        title: hint.title,
        artistMbid: null,
      };
    }
  }
  const recent = recentlyPlayed(db, 1)[0];
  if (recent?.recording_mbid) {
    return {
      recordingMbid: recent.recording_mbid,
      artist: recent.artist ?? "Unknown",
      title: recent.title ?? "Untitled",
      artistMbid: recent.artist_mbid,
    };
  }
  const any = db
    .prepare(
      `SELECT * FROM tracks WHERE status = 'ready' AND recording_mbid IS NOT NULL ORDER BY RANDOM() LIMIT 1`,
    )
    .get() as TrackRow | undefined;
  if (!any?.recording_mbid) return null;
  return {
    recordingMbid: any.recording_mbid,
    artist: any.artist ?? "Unknown",
    title: any.title ?? "Untitled",
    artistMbid: any.artist_mbid,
  };
}

/** Tags a bounded slice of the library so a start does not look up every artist. */
export async function taggedOwned(db: Db, tags: TagBook): Promise<PickTrack[]> {
  const rows = ownedPool(db);
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = (row.artist_mbid || row.artist || "").toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const byArtist = new Map<string, TrackRow[]>();
  for (const row of rows) {
    const key = (row.artist_mbid || row.artist || "").toLowerCase();
    const list = byArtist.get(key) ?? [];
    list.push(row);
    byArtist.set(key, list);
  }
  const artists = [...byArtist.keys()];
  const step = Math.max(1, Math.floor(artists.length / TAG_FETCH) || 1);
  const chosen = artists.filter((_, i) => i % step === 0).slice(0, TAG_FETCH);
  const sample = chosen.flatMap((key) => (byArtist.get(key) ?? []).slice(0, 3)).slice(0, OWNED_SCAN);
  const out: PickTrack[] = [];
  for (const row of sample) {
    if (!row.recording_mbid) continue;
    const key = (row.artist_mbid || row.artist || "").toLowerCase();
    const info = await tags.artist(row.artist ?? "Unknown", row.artist_mbid);
    out.push({
      recordingMbid: row.recording_mbid,
      title: row.title ?? "Untitled",
      artistName: row.artist ?? "Unknown",
      artistMbid: row.artist_mbid,
      releaseMbid: row.release_mbid,
      albumTitle: row.album,
      durationSec: row.duration_sec,
      tags: info.tags,
      listeners: info.listeners,
      ownedCount: counts.get(key) ?? 1,
    });
  }
  return out;
}

/** Missing songs from related artists, for the download slot. */
export async function downloadPool(
  db: Db,
  mb: MusicBrainzClient,
  tags: TagBook,
  seedMbid: string | null,
): Promise<PickTrack[]> {
  if (!seedMbid) return [];
  const seed = await mb.getArtist(seedMbid).catch(() => null);
  if (!seed) return [];
  const artists = [{ id: seed.id, name: seed.name }, ...seed.suggestedArtists];
  const out: PickTrack[] = [];
  for (const artist of artists.slice(0, 6)) {
    const details = artist.id === seed.id ? seed : await mb.getArtist(artist.id).catch(() => null);
    if (!details) continue;
    const info = await tags.artist(details.name, details.id);
    for (const rec of details.topRecordings) {
      const owned = findByMbid(db, rec.id);
      if (owned) continue;
      out.push({
        recordingMbid: rec.id,
        title: rec.title,
        artistName: rec.artist || details.name,
        artistMbid: details.id,
        releaseMbid: rec.releaseMbid,
        albumTitle: rec.releaseTitle,
        durationSec: rec.lengthSec,
        tags: info.tags,
        listeners: info.listeners,
        ownedCount: 0,
      });
    }
  }
  return out;
}
