import type { Db } from "../db/client.js";
import { tracksByAlbumTags, tracksByRelease } from "../db/repos/libraryQueries.js";
import type { TrackRow } from "../db/repos/tracks.js";
import { isNotFound, isUnavailable } from "../discovery/mbErrors.js";
import type { MbRelease, MbReleaseKind, MusicBrainzClient } from "../discovery/musicbrainz.js";
import { mergeAlbum } from "./albumMerge.js";
import { albumAvailability, enrichTracks } from "./availability.js";
import { releaseCoverUrl, releaseGroupCoverUrl, type AlbumItem, type TrackItem } from "./items.js";
import { localAlbumKey, parseLocalAlbumKey, trackItemFromRow } from "./libraryItems.js";

/**
 * Why only the owned songs are listed: the full list was not asked for yet, MusicBrainz is
 * busy, MusicBrainz has no such release, or the files carry no release id.
 */
export type IncompleteReason = "loading" | "busy" | "unknown" | "untagged";

export type AlbumDetail = Omit<AlbumItem, "primaryType"> & {
  releaseMbid: string | null;
  releaseGroupMbid: string | null;
  /** False when `tracks` holds the owned songs only, not the whole release. */
  complete: boolean;
  incompleteReason: IncompleteReason | null;
  tracks: TrackItem[];
  /** Owned files filed under this album that are not on its tracklist. */
  extraTracks: TrackItem[];
};

/** The whole release, each track marked owned, missing or downloading. */
export function releaseDetail(db: Db, release: MbRelease, owned: TrackRow[]): AlbumDetail {
  const coverUrl = release.releaseGroupMbid
    ? releaseGroupCoverUrl(release.releaseGroupMbid)
    : releaseCoverUrl(release.id);
  const merged = mergeAlbum(
    release.tracks,
    owned,
    (row) => row.recording_mbid,
    (row) => row.title,
  );
  const shared = {
    artistName: release.artist,
    artistMbid: release.artistMbid,
    releaseMbid: release.id,
    releaseGroupMbid: release.releaseGroupMbid,
    albumTitle: release.title,
    coverUrl,
  };
  const tracks = enrichTracks(
    db,
    merged.tracks.map(({ release: t, owned: row }) => ({
      ...shared,
      // The owned file's id, so playback finds the file even when it is another recording.
      recordingMbid: row?.recording_mbid ?? t.recordingMbid,
      title: t.title,
      durationSec: row?.duration_sec ?? t.lengthSec,
    })),
  );
  const extraTracks = merged.extras.map((row) => ({ ...trackItemFromRow(row), coverUrl }));
  const ownedCount = tracks.filter((t) => t.availability === "owned").length;
  return {
    key: release.id,
    kind: "release",
    title: release.title,
    artistName: release.artist,
    artistMbid: release.artistMbid,
    releaseMbid: release.id,
    releaseGroupMbid: release.releaseGroupMbid,
    coverUrl,
    year: release.year,
    availability: albumAvailability(ownedCount, tracks.length),
    ownedCount,
    trackCount: tracks.length,
    complete: true,
    incompleteReason: null,
    tracks,
    extraTracks,
  };
}

function ownedOnlyDetail(key: string, rows: TrackRow[], reason: IncompleteReason): AlbumDetail {
  const first = rows[0];
  const tracks = rows.map(trackItemFromRow);
  return {
    key,
    kind: first.release_mbid ? "release" : "local",
    title: first.album ?? "Unknown album",
    artistName: first.artist ?? "Unknown",
    artistMbid: first.artist_mbid,
    releaseMbid: first.release_mbid,
    releaseGroupMbid: null,
    coverUrl: releaseCoverUrl(first.release_mbid),
    year: null,
    availability: "owned",
    ownedCount: tracks.length,
    trackCount: tracks.length,
    complete: false,
    incompleteReason: reason,
    tracks,
    extraTracks: [],
  };
}

/**
 * An album as the library shows it: the full release when MusicBrainz knows it, otherwise
 * the owned songs alone. `null` when nothing is known under `key`; throws when MusicBrainz
 * is unavailable and there is nothing owned to show instead.
 */
export async function libraryAlbumDetail(
  db: Db,
  mb: MusicBrainzClient,
  key: string,
  opts: { kind?: MbReleaseKind; ownedOnly?: boolean } = {},
): Promise<AlbumDetail | null> {
  const local = parseLocalAlbumKey(key);
  if (local) {
    const rows = tracksByAlbumTags(db, local.artist, local.album);
    if (rows.length === 0) return null;
    return ownedOnlyDetail(localAlbumKey(rows[0].artist, rows[0].album), rows, "untagged");
  }
  const rows = tracksByRelease(db, key);
  // The quick answer the page shows while the full tracklist is on its way.
  if (opts.ownedOnly) return rows.length ? ownedOnlyDetail(key, rows, "loading") : null;
  try {
    const release = await mb.getRelease(key, opts.kind);
    return releaseDetail(db, release, release.id === key ? rows : tracksByRelease(db, release.id));
  } catch (err) {
    const reason = isUnavailable(err) ? "busy" : isNotFound(err) ? "unknown" : null;
    if (!reason) throw err;
    if (rows.length === 0) {
      if (reason === "busy") throw err;
      return null;
    }
    return ownedOnlyDetail(key, rows, reason);
  }
}
