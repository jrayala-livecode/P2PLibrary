import type { LfArtist } from "../discovery/lastfm.js";
import type { ArtistItem } from "./items.js";

export type ExploreSeed = {
  youMightLike: ArtistItem[];
  somethingDifferent: ArtistItem | null;
};

const toItem = (a: LfArtist): ArtistItem => ({
  artistMbid: a.mbid,
  name: a.name,
  imageUrl: a.imageUrl,
  disambiguation: null,
  trackCount: null,
  albumCount: null,
});

/**
 * Picks discovery shelves from Last.fm similar-artist lists.
 * Strong matches fill "You might like"; one weak match becomes "Something different".
 */
export function pickExploreSeed(
  pools: LfArtist[][],
  ownedNames: Set<string>,
  opts: { likeLimit?: number; rng?: () => number } = {},
): ExploreSeed {
  const likeLimit = opts.likeLimit ?? 12;
  const rng = opts.rng ?? Math.random;
  const owned = (n: string) => ownedNames.has(n.toLowerCase());

  const byName = new Map<string, LfArtist>();
  for (const pool of pools) {
    for (const a of pool) {
      if (!a.name || owned(a.name)) continue;
      const key = a.name.toLowerCase();
      const prev = byName.get(key);
      if (!prev || a.match > prev.match) byName.set(key, a);
    }
  }
  const all = [...byName.values()].sort((a, b) => b.match - a.match);
  if (all.length === 0) return { youMightLike: [], somethingDifferent: null };

  const strong = all.filter((a) => a.match >= 0.2);
  const weak = all.filter((a) => a.match < 0.15);
  // Strongest matches first so the shelf is stable and useful.
  const youMightLike = (strong.length ? strong : all).slice(0, likeLimit).map(toItem);

  const likeNames = new Set(youMightLike.map((a) => a.name.toLowerCase()));
  const vaguePool = (weak.length ? weak : all.slice(Math.floor(all.length * 0.7))).filter(
    (a) => !likeNames.has(a.name.toLowerCase()),
  );
  // One pick from the weak end; rng only chooses among equals at the bottom.
  const somethingDifferent =
    vaguePool.length === 0 ? null : toItem(vaguePool[Math.floor(rng() * vaguePool.length)]);

  return { youMightLike, somethingDifferent };
}
