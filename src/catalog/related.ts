import type { Db } from "../db/client.js";
import type { LastFmClient } from "../discovery/lastfm.js";
import { enrichTracks } from "./availability.js";
import {
  artistImageUrl,
  releaseGroupCoverUrl,
  type AlbumItem,
  type ArtistItem,
  type TrackItem,
} from "./items.js";

export type RelatedBundle = {
  artists: ArtistItem[];
  albums: AlbumItem[];
  tracks: TrackItem[];
};

const empty: RelatedBundle = { artists: [], albums: [], tracks: [] };

/** Last.fm similar artists/albums/tracks, enriched with local availability. */
export async function relatedFor(
  db: Db,
  lf: LastFmClient,
  seed: { artist: string; album?: string | null; title?: string | null },
): Promise<RelatedBundle> {
  if (!lf.enabled || !seed.artist) return empty;
  const [artists, albums, tracks] = await Promise.all([
    lf.similarArtists(seed.artist).catch(() => []),
    seed.album ? lf.similarAlbums(seed.artist, seed.album).catch(() => []) : Promise.resolve([]),
    seed.title ? lf.similarTracks(seed.artist, seed.title).catch(() => []) : Promise.resolve([]),
  ]);
  return {
    artists: artists.slice(0, 12).map((a) => ({
      artistMbid: a.mbid,
      name: a.name,
      imageUrl: a.imageUrl ?? artistImageUrl(a.mbid),
      disambiguation: null,
      trackCount: null,
      albumCount: null,
    })),
    albums: albums.slice(0, 12).map((a) => ({
      key: a.mbid ?? `lf:${a.artist}:${a.name}`,
      kind: a.mbid ? ("release-group" as const) : ("local" as const),
      title: a.name,
      artistName: a.artist,
      artistMbid: null,
      coverUrl: a.imageUrl ?? releaseGroupCoverUrl(a.mbid),
      year: null,
      primaryType: null,
      availability: "missing" as const,
      ownedCount: 0,
      trackCount: null,
    })),
    tracks: enrichTracks(
      db,
      tracks.slice(0, 12).map((t) => ({
        recordingMbid: t.mbid || `lf:${t.artist}:${t.name}`,
        title: t.name,
        artistName: t.artist,
        artistMbid: null,
        releaseMbid: null,
        albumTitle: null,
        durationSec: t.durationSec,
      })),
    ),
  };
}
