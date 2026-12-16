import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { albumAvailability, enrichTracks } from "../../catalog/availability.js";
import {
  artistImageUrl,
  releaseCoverUrl,
  releaseGroupCoverUrl,
  type AlbumItem,
} from "../../catalog/items.js";
import { ownedAlbumCounts } from "../../db/repos/libraryQueries.js";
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
        imageUrl: a.imageUrl ?? artistImageUrl(a.id),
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
    const coverUrl = release.releaseGroupMbid
      ? releaseGroupCoverUrl(release.releaseGroupMbid)
      : releaseCoverUrl(release.id);
    const tracks = enrichTracks(
      s.db,
      release.tracks.map((t) => ({
        recordingMbid: t.recordingMbid,
        title: t.title,
        artistName: release.artist,
        artistMbid: release.artistMbid,
        releaseMbid: release.id,
        releaseGroupMbid: release.releaseGroupMbid,
        albumTitle: release.title,
        coverUrl,
        durationSec: t.lengthSec,
      })),
    );
    const ownedCount = tracks.filter((t) => t.availability === "owned").length;
    return c.json({
      key: release.id,
      kind: "release",
      releaseMbid: release.id,
      releaseGroupMbid: release.releaseGroupMbid,
      title: release.title,
      artistName: release.artist,
      artistMbid: release.artistMbid,
      coverUrl,
      year: release.year,
      availability: albumAvailability(ownedCount, tracks.length),
      ownedCount,
      trackCount: tracks.length,
      tracks,
    });
  });
}
