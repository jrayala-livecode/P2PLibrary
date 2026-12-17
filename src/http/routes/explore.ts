import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { exploreFromMusicBrainz } from "../../catalog/mbExplore.js";
import { pickExploreSeed } from "../../catalog/exploreSeed.js";
import { artistNames, pageArtists } from "../../db/repos/libraryQueries.js";

const SEED_ARTISTS = 4;

export function registerExploreRoutes(app: Hono, s: AppServices) {
  /** Artists to browse when Explore has no search query. */
  app.get("/api/explore", async (c) => {
    const names = artistNames(s.db);
    const owned = new Set(names.map((n) => n.toLowerCase()));
    const day = Math.floor(Date.now() / 86_400_000);
    // Prefer artists that have an MBID so MusicBrainz relations work.
    const withMbid = pageArtists(s.db, { limit: 200 }).items.filter((a) => a.artist_mbid);
    const pool = withMbid.length ? withMbid : pageArtists(s.db, { limit: 200 }).items;
    const start = pool.length ? day % pool.length : 0;
    const seeds = Array.from({ length: Math.min(SEED_ARTISTS, pool.length) }, (_, i) => {
      const row = pool[(start + i) % pool.length];
      return { artist_name: row.artist_name, artist_mbid: row.artist_mbid };
    });

    if (s.lastfm.enabled) {
      const pools = await Promise.all(
        seeds.map((a) => s.lastfm.similarArtists(a.artist_name).catch(() => [])),
      );
      const fromLf = pickExploreSeed(pools, owned, { rng: () => (day % 1000) / 1000 });
      if (fromLf.youMightLike.length) {
        return c.json({ ...fromLf, available: true, source: "lastfm" });
      }
    }

    const fromMb = await exploreFromMusicBrainz(s.mb, seeds, owned);
    return c.json({
      ...fromMb,
      available: fromMb.youMightLike.length > 0,
      source: "musicbrainz",
    });
  });
}
