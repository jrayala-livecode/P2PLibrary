import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { releaseDetail } from "../../catalog/albumView.js";
import { enrichTracks } from "../../catalog/availability.js";
import { artistImageUrl, releaseGroupCoverUrl, type AlbumItem } from "../../catalog/items.js";
import { ownedAlbumCounts, tracksByRelease } from "../../db/repos/libraryQueries.js";
import { oneOf } from "../paging.js";

export function registerCatalogRoutes(app: Hono, s: AppServices) {
  app.get("/api/artists/:mbid", async (c) => {
    const artist = await s.mb.getArtist(c.req.param("mbid"));
    const topTracks = enrichTracks(
      s.db,
      artist.topRecordings.map((t) => ({
        recordingMbid: t.id,
        title: t.title,
        artistName: t.artist,
        artistMbid: artist.id,
        releaseMbid: t.releaseMbid,
        albumTitle: t.releaseTitle,
        durationSec: t.lengthSec,
      })),
    );
    const owned = ownedAlbumCounts(s.db, artist.id, artist.name);
    const albums: AlbumItem[] = artist.releaseGroups.map((rg) => {
      const ownedCount = owned.get(rg.title.toLowerCase()) ?? 0;
      return {
        key: rg.id,
        kind: "release-group",
        title: rg.title,
        artistName: artist.name,
        artistMbid: artist.id,
        coverUrl: releaseGroupCoverUrl(rg.id),
        year: rg.year,
        primaryType: rg.primaryType,
        // The track count is unknown until the release is opened.
        availability: ownedCount > 0 ? "partial" : "missing",
        ownedCount,
        trackCount: null,
      };
    });
    return c.json({
      artistMbid: artist.id,
      name: artist.name,
      imageUrl: artist.imageUrl,
      bio: artist.bio,
      topTracks,
      topTracksUnavailable: artist.topRecordingsUnavailable === true,
      albums,
      suggestedArtists: artist.suggestedArtists.map((a) => ({
        artistMbid: a.id,
        name: a.name,
        imageUrl: a.imageUrl ?? artistImageUrl(a.id, a.name),
        disambiguation: null,
        trackCount: null,
        albumCount: null,
      })),
    });
  });

  app.get("/api/releases/:mbid", async (c) => {
    const kind = oneOf(c.req.query("kind"), ["release", "release-group"] as const, "release");
    const release = await s.mb.getRelease(
      c.req.param("mbid"),
      c.req.query("kind") ? kind : undefined,
    );
    return c.json(releaseDetail(s.db, release, tracksByRelease(s.db, release.id)));
  });
}
