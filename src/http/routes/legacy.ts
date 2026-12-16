import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { enrichTracks } from "../../catalog/availability.js";
import { trackItemFromRow } from "../../catalog/libraryItems.js";
import { playlistEntryInput } from "../../catalog/playlistItems.js";
import { pageTracks } from "../../db/repos/libraryQueries.js";
import { getPlaylist, pagePlaylistTracks } from "../../db/repos/playlists.js";

/** Unpaged endpoints the pre-overhaul UI still calls; removed once the pages move over. */
export function registerLegacyRoutes(app: Hono, s: AppServices) {
  app.get("/api/search", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    if (!q) return c.json({ artists: [], recordings: [], albums: [] });
    const [artists, recordings] = [
      await s.mb.searchArtists(q, { limit: 8 }),
      await s.mb.searchRecordings(q, { limit: 12 }),
    ];
    return c.json({
      artists: artists.items.map((a) => ({ artistMbid: a.id, name: a.name, imageUrl: null })),
      recordings: enrichTracks(
        s.db,
        recordings.items.map((r) => ({
          recordingMbid: r.id,
          title: r.title,
          artistName: r.artist,
          artistMbid: r.artistMbid,
          releaseMbid: r.releaseMbid,
          durationSec: r.lengthSec,
        })),
      ),
      albums: [],
    });
  });

  app.get("/api/library", (c) =>
    c.json(pageTracks(s.db, { limit: 200, sort: "artist" }).items.map(trackItemFromRow)),
  );

  app.get("/api/playlists/:id", (c) => {
    const pl = getPlaylist(s.db, c.req.param("id"));
    if (!pl) return c.json({ error: "not_found" }, 404);
    const rows = pagePlaylistTracks(s.db, pl.id, 0, 200);
    return c.json({
      id: pl.id,
      name: pl.name,
      description: pl.description,
      tracks: enrichTracks(s.db, rows.map(playlistEntryInput)),
    });
  });
}
