import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import type { LfArtist } from "../discovery/lastfm.js";
import { artistImageUrl, type ArtistItem } from "./items.js";
import { pickExploreSeed, type ExploreSeed } from "./exploreSeed.js";

const toLf = (
  a: { id: string; name: string; imageUrl: string | null },
  match: number,
): LfArtist => ({
  name: a.name,
  mbid: a.id,
  match,
  imageUrl: a.imageUrl ?? artistImageUrl(a.id, a.name),
});

/**
 * Discovery when Last.fm is unavailable: MusicBrainz artist-rels as "close", and
 * one hop further as "vague".
 */
export async function exploreFromMusicBrainz(
  mb: MusicBrainzClient,
  seeds: Array<{ artist_name: string; artist_mbid: string | null }>,
  ownedNames: Set<string>,
): Promise<ExploreSeed> {
  const pools: LfArtist[][] = [];
  for (const seed of seeds) {
    if (!seed.artist_mbid) continue;
    try {
      const artist = await mb.getArtist(seed.artist_mbid);
      pools.push(artist.suggestedArtists.map((a, i) => toLf(a, 0.9 - i * 0.05)));
      const hop = artist.suggestedArtists[0];
      if (hop) {
        try {
          const next = await mb.getArtist(hop.id);
          pools.push(next.suggestedArtists.map((a, i) => toLf(a, 0.08 - i * 0.005)));
        } catch {
          /* ignore hop failures */
        }
      }
    } catch {
      /* soft-fail per seed */
    }
  }
  return pickExploreSeed(pools, ownedNames);
}

export async function relatedArtistsFromMb(
  mb: MusicBrainzClient,
  artistMbid: string | null,
  artistName: string,
): Promise<ArtistItem[]> {
  let mbid = artistMbid;
  if (!mbid) {
    const hit = await mb.searchArtists(artistName, { limit: 1 }).catch(() => null);
    mbid = hit?.items[0]?.id ?? null;
  }
  if (!mbid) return [];
  try {
    const artist = await mb.getArtist(mbid);
    return artist.suggestedArtists.map((a) => ({
      artistMbid: a.id,
      name: a.name,
      imageUrl: a.imageUrl ?? artistImageUrl(a.id, a.name),
      disambiguation: null,
      trackCount: null,
      albumCount: null,
    }));
  } catch {
    return [];
  }
}
