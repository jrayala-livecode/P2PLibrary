import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { libraryAlbumDetail } from "../../catalog/albumView.js";
import { enrichTracks } from "../../catalog/availability.js";
import { relatedFor } from "../../catalog/related.js";
import { findByMbid } from "../../db/repos/tracks.js";
import { isNotFound } from "../../discovery/mbErrors.js";

export function registerRelatedRoutes(app: Hono, s: AppServices) {
  app.get("/api/artists/:mbid/related", async (c) => {
    const artist = await s.mb.getArtist(c.req.param("mbid"));
    const related = await relatedFor(s.db, s.lastfm, { artist: artist.name, artistMbid: artist.id }, s.mb);
    // Prefer Last.fm for this shelf; drop artists already on the MB "Fans also like" list.
    const fans = new Set(artist.suggestedArtists.map((a) => a.name.toLowerCase()));
    return c.json({
      artists: related.artists.filter((a) => !fans.has(a.name.toLowerCase())),
      albums: related.albums,
      tracks: related.tracks,
    });
  });

  app.get("/api/library/albums/:key/related", async (c) => {
    const album = await libraryAlbumDetail(s.db, s.mb, c.req.param("key"), { ownedOnly: true });
    if (!album) return c.json({ error: "not_found" }, 404);
    return c.json(await relatedFor(s.db, s.lastfm, { artist: album.artistName, artistMbid: album.artistMbid, album: album.title }, s.mb));
  });

  app.get("/api/releases/:mbid/related", async (c) => {
    try {
      const release = await s.mb.getRelease(c.req.param("mbid"));
      return c.json(
        await relatedFor(s.db, s.lastfm, { artist: release.artist, artistMbid: release.artistMbid, album: release.title }, s.mb),
      );
    } catch (err) {
      if (isNotFound(err)) return c.json({ error: "not_found" }, 404);
      throw err;
    }
  });

  app.get("/api/recordings/:mbid", async (c) => {
    const mbid = c.req.param("mbid");
    const local = findByMbid(s.db, mbid);
    let title = local?.title ?? null;
    let artistName = local?.artist ?? null;
    let artistMbid = local?.artist_mbid ?? null;
    let albumTitle = local?.album ?? null;
    let releaseMbid = local?.release_mbid ?? null;
    let durationSec = local?.duration_sec ?? null;

    if (!title) {
      const rec = await s.mb.getRecording(mbid);
      if (!rec) return c.json({ error: "not_found" }, 404);
      title = rec.title;
      artistName = rec.artist;
      artistMbid = rec.artistMbid ?? null;
      albumTitle = rec.releaseTitle ?? null;
      releaseMbid = rec.releaseId ?? null;
      durationSec = rec.length;
    }

    const [track] = enrichTracks(s.db, [
      {
        recordingMbid: mbid,
        title: title!,
        artistName: artistName ?? "Unknown",
        artistMbid,
        releaseMbid,
        albumTitle,
        durationSec,
      },
    ]);
    const related = await relatedFor(s.db, s.lastfm, {
      artist: track.artistName,
      artistMbid: track.artistMbid,
      album: track.albumTitle,
      title: track.title,
    }, s.mb);
    return c.json({ track, ...related });
  });

  app.get("/api/recordings/:mbid/related", async (c) => {
    const mbid = c.req.param("mbid");
    const local = findByMbid(s.db, mbid);
    let artist = local?.artist ?? null;
    let artistMbid = local?.artist_mbid ?? null;
    let title = local?.title ?? null;
    let album = local?.album ?? null;
    if (!artist || !title) {
      const rec = await s.mb.getRecording(mbid);
      if (!rec) return c.json({ error: "not_found" }, 404);
      artist = rec.artist;
      artistMbid = rec.artistMbid ?? null;
      title = rec.title;
      album = rec.releaseTitle ?? null;
    }
    return c.json(
      await relatedFor(s.db, s.lastfm, { artist, album, title, artistMbid }, s.mb),
    );
  });
}
