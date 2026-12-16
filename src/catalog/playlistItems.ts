import type { PlaylistEntryRow, PlaylistSummaryRow } from "../db/repos/playlists.js";
import type { TrackInput } from "./availability.js";
import { releaseCoverUrl } from "./items.js";

export type PlaylistSummary = {
  id: string;
  name: string;
  description: string | null;
  trackCount: number;
  coverUrl: string | null;
  updatedAt: string;
};

export function playlistSummary(row: PlaylistSummaryRow): PlaylistSummary {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    trackCount: row.track_count,
    coverUrl: releaseCoverUrl(row.cover_release_mbid),
    updatedAt: row.updated_at,
  };
}

/** Prefers what the playlist stored, then what the owned file knows. */
export function playlistEntryInput(row: PlaylistEntryRow): TrackInput {
  return {
    recordingMbid: row.recording_mbid,
    title: row.title ?? "Untitled",
    artistName: row.artist_name ?? "Unknown",
    artistMbid: row.artist_mbid ?? row.owned_artist_mbid,
    releaseMbid: row.release_mbid ?? row.owned_release_mbid,
    albumTitle: row.owned_album,
    durationSec: row.duration_sec ?? row.owned_duration_sec,
  };
}
