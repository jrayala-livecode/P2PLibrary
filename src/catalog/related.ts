import type { Db } from "../db/client.js";
import type { LastFmClient } from "../discovery/lastfm.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import { enrichTracks } from "./availability.js";
import {
  artistImageUrl,
  releaseGroupCoverUrl,
  type AlbumItem,
  type ArtistItem,
  type TrackItem,
} from "./items.js";
import { relatedArtistsFromMb } from "./mbExplore.js";

export type RelatedBundle = {
  artists: ArtistItem[];
  albums: AlbumItem[];
  tracks: TrackItem[];
};

const empty: RelatedBundle = { artists: [], albums: [], tracks: [] };

/** Last.fm similar when it works; otherwise MusicBrainz artist-rels and their top songs/albums. */
export async function relatedFor(
  db: Db,
  lf: LastFmClient,
  seed: { artist: string; artistMbid?: string | null; album?: string | null; title?: string | null },
  mb?: MusicBrainzClient,
): Promise<RelatedBundle> {
  if (lf.enabled && seed.artist) {
    const [artists, albums, tracks] = await Promise.all([
      lf.similarArtists(seed.artist).catch(() => []),
      seed.album ? lf.similarAlbums(seed.artist, seed.album).catch(() => []) : Promise.resolve([]),
      seed.title ? lf.similarTracks(seed.artist, seed.title).catch(() => []) : Promise.resolve([]),
    ]);
    if (artists.length || albums.length || tracks.length) {
      return {
        artists: artists.slice(0, 12).map((a) => ({
          artistMbid: a.mbid,
          name: a.name,
          imageUrl: a.imageUrl ?? artistImageUrl(a.mbid, a.name),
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
  }

  if (!mb || !seed.artist) return empty;
  const artists = await relatedArtistsFromMb(mb, seed.artistMbid ?? null, seed.artist);
  const albums: AlbumItem[] = [];
  const trackInputs: Array<{
    recordingMbid: string;
    title: string;
    artistName: string;
    artistMbid: string | null;
    releaseMbid: string | null;
    albumTitle: string | null;
    durationSec: number | null;
  }> = [];
  for (const a of artists.slice(0, 4)) {
    if (!a.artistMbid) continue;
    try {
      const detail = await mb.getArtist(a.artistMbid);
      for (const rg of detail.releaseGroups.slice(0, 3)) {
        albums.push({
          key: rg.id,
          kind: "release-group",
          title: rg.title,
          artistName: detail.name,
          artistMbid: detail.id,
          coverUrl: releaseGroupCoverUrl(rg.id),
          year: rg.year,
          primaryType: rg.primaryType,
          availability: "missing",
          ownedCount: 0,
          trackCount: null,
        });
      }
      for (const t of detail.topRecordings.slice(0, 3)) {
        trackInputs.push({
          recordingMbid: t.id,
          title: t.title,
          artistName: t.artist,
          artistMbid: detail.id,
          releaseMbid: t.releaseMbid,
          albumTitle: t.releaseTitle,
          durationSec: t.lengthSec,
        });
      }
    } catch {
      /* soft-fail */
    }
  }
  return {
    artists: artists.slice(0, 12),
    albums: albums.slice(0, 12),
    tracks: enrichTracks(db, trackInputs.slice(0, 12)),
  };
}
