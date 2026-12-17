import type { AlbumRow, ArtistRow } from "../db/repos/libraryQueries.js";
import type { TrackRow } from "../db/repos/tracks.js";
import type { JobRow } from "../db/repos/jobs.js";
import {
  artistImageUrl,
  releaseCoverUrl,
  type AlbumItem,
  type ArtistItem,
  type TrackItem,
} from "./items.js";

const LOCAL_PREFIX = "local:";

/** Albums without a release MBID are addressed by their artist and album tags. */
export function localAlbumKey(artist: string | null, album: string | null): string {
  const packed = JSON.stringify([artist ?? "", album ?? ""]);
  return LOCAL_PREFIX + Buffer.from(packed, "utf8").toString("base64url");
}

export function parseLocalAlbumKey(key: string): { artist: string; album: string } | null {
  if (!key.startsWith(LOCAL_PREFIX)) return null;
  try {
    const [artist, album] = JSON.parse(
      Buffer.from(key.slice(LOCAL_PREFIX.length), "base64url").toString("utf8"),
    ) as [string, string];
    return { artist: String(artist), album: String(album) };
  } catch {
    return null;
  }
}

/** Library rows are owned by definition, so no availability lookup is needed. */
export function trackItemFromRow(row: TrackRow): TrackItem {
  return {
    recordingMbid: row.recording_mbid!,
    title: row.title ?? "Untitled",
    artistName: row.artist ?? "Unknown",
    artistMbid: row.artist_mbid,
    releaseMbid: row.release_mbid,
    releaseGroupMbid: null,
    albumTitle: row.album,
    coverUrl: releaseCoverUrl(row.release_mbid),
    durationSec: row.duration_sec,
    availability: "owned",
    jobId: null,
    progress: null,
  };
}

export function albumItemFromRow(row: AlbumRow): AlbumItem {
  return {
    key: row.release_mbid ?? localAlbumKey(row.artist_name, row.album_title),
    kind: row.release_mbid ? "release" : "local",
    title: row.album_title ?? "Unknown album",
    artistName: row.artist_name ?? "Unknown",
    artistMbid: row.artist_mbid,
    coverUrl: releaseCoverUrl(row.release_mbid),
    year: null,
    primaryType: null,
    availability: "owned",
    ownedCount: row.track_count,
    trackCount: row.track_count,
  };
}

export function artistItemFromRow(row: ArtistRow): ArtistItem {
  return {
    artistMbid: row.artist_mbid,
    name: row.artist_name,
    imageUrl: artistImageUrl(row.artist_mbid, row.artist_name),
    disambiguation: null,
    trackCount: row.track_count,
    albumCount: row.album_count,
  };
}

export type DownloadItem = {
  jobId: string;
  recordingMbid: string;
  releaseMbid: string | null;
  title: string;
  artistName: string;
  albumTitle: string | null;
  coverUrl: string | null;
  status: string;
  progress: number;
  error: string | null;
};

export function downloadItemFromJob(job: JobRow): DownloadItem {
  return {
    jobId: job.id,
    recordingMbid: job.recording_mbid,
    releaseMbid: job.release_mbid,
    title: job.title ?? "Untitled",
    artistName: job.artist ?? "Unknown",
    albumTitle: job.album,
    coverUrl: releaseCoverUrl(job.release_mbid),
    status: job.status,
    progress: job.progress,
    error: job.error,
  };
}

/** First index of each A-Z bucket in the artist list; everything else is "#". */
export function letterOffsets(names: string[]): Array<{ letter: string; offset: number }> {
  const seen = new Map<string, number>();
  names.forEach((name, i) => {
    const first = name.trim().charAt(0).toUpperCase();
    const letter = first >= "A" && first <= "Z" ? first : "#";
    if (!seen.has(letter)) seen.set(letter, i);
  });
  return [...seen.entries()]
    .map(([letter, offset]) => ({ letter, offset }))
    .sort((a, b) => a.offset - b.offset);
}
