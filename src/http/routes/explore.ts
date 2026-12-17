import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { pickExploreSeed } from "../../catalog/exploreSeed.js";
import { artistNames, randomArtists } from "../../db/repos/libraryQueries.js";

const SEED_ARTISTS = 6;

export function registerExploreRoutes(app: Hono, s: AppServices) {
  /** Artists to browse when Explore has no search query. */
  app.get("/api/explore", async (c) => {
    if (!s.lastfm.enabled) {
      return c.json({ youMightLike: [], somethingDifferent: null, available: false });
    }
    // A rotating but stable slice of the library (by day) so Explore changes slowly, not every refresh.
    const names = artistNames(s.db);
    const owned = new Set(names.map((n) => n.toLowerCase()));
    const day = Math.floor(Date.now() / 86_400_000);
    const start = names.length ? day % names.length : 0;
    const seeds = Array.from({ length: Math.min(SEED_ARTISTS, names.length) }, (_, i) => {
      const name = names[(start + i) % names.length];
      return { artist_name: name };
    });
    const pools = await Promise.all(
      seeds.map((a) => s.lastfm.similarArtists(a.artist_name).catch(() => [])),
    );
    const seed = pickExploreSeed(pools, owned, { rng: () => (day % 1000) / 1000 });
    return c.json({ ...seed, available: true });
  });
}
