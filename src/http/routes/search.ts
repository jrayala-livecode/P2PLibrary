import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { enrichTracks } from "../../catalog/availability.js";
import { artistImageUrl, releaseGroupCoverUrl, type AlbumItem, type ArtistItem } from "../../catalog/items.js";
import { pageParams } from "../paging.js";

const EMPTY = { total: 0, offset: 0, items: [] };

export function registerSearchRoutes(app: Hono, s: AppServices) {
  app.get("/api/search/songs", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    if (!q) return c.json(EMPTY);
    const page = await s.mb.searchRecordings(q, pageParams(c, 25));
    const items = enrichTracks(
      s.db,
      page.items.map((r) => ({
        recordingMbid: r.id,
        title: r.title,
        artistName: r.artist,
        artistMbid: r.artistMbid,
        releaseMbid: r.releaseMbid,
        albumTitle: r.releaseTitle,
        durationSec: r.lengthSec,
      })),
    );
    return c.json({ total: page.total, offset: page.offset, items });
  });

  app.get("/api/search/albums", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    if (!q) return c.json(EMPTY);
    const page = await s.mb.searchReleaseGroups(q, pageParams(c, 25));
    const items: AlbumItem[] = page.items.map((rg) => ({
      key: rg.id,
      kind: "release-group",
      title: rg.title,
      artistName: rg.artist,
      artistMbid: rg.artistMbid,
      coverUrl: releaseGroupCoverUrl(rg.id),
      year: rg.year,
      primaryType: rg.primaryType,
      availability: "missing",
      ownedCount: 0,
      trackCount: null,
    }));
    return c.json({ total: page.total, offset: page.offset, items });
  });

  app.get("/api/search/artists", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    if (!q) return c.json(EMPTY);
    const page = await s.mb.searchArtists(q, pageParams(c, 25));
    const items: ArtistItem[] = page.items.map((a) => ({
      artistMbid: a.id,
      name: a.name,
      imageUrl: artistImageUrl(a.id, a.name),
      disambiguation: a.disambiguation,
      trackCount: null,
      albumCount: null,
    }));
    return c.json({ total: page.total, offset: page.offset, items });
  });
}
