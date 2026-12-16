import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import {
  albumItemFromRow,
  artistItemFromRow,
  letterOffsets,
  localAlbumKey,
  parseLocalAlbumKey,
  trackItemFromRow,
} from "../../catalog/libraryItems.js";
import { releaseCoverUrl } from "../../catalog/items.js";
import {
  artistNames,
  pageAlbums,
  pageArtists,
  pageTracks,
  tracksByAlbumTags,
  tracksByRelease,
} from "../../db/repos/libraryQueries.js";
import { scanLibrary } from "../../library/scanner.js";
import { oneOf, pageParams } from "../paging.js";

const TRACK_SORTS = ["added", "title", "artist", "album", "random"] as const;
const ALBUM_SORTS = ["added", "title", "artist"] as const;

export function registerLibraryRoutes(app: Hono, s: AppServices) {
  app.get("/api/library/tracks", (c) => {
    const page = pageTracks(s.db, {
      ...pageParams(c),
      sort: oneOf(c.req.query("sort"), TRACK_SORTS, "added"),
      q: c.req.query("q"),
    });
    return c.json({ ...page, items: page.items.map(trackItemFromRow) });
  });

  app.get("/api/library/albums", (c) => {
    const page = pageAlbums(s.db, {
      ...pageParams(c),
      sort: oneOf(c.req.query("sort"), ALBUM_SORTS, "added"),
      q: c.req.query("q"),
    });
    return c.json({ ...page, items: page.items.map(albumItemFromRow) });
  });

  app.get("/api/library/artists", (c) => {
    const page = pageArtists(s.db, { ...pageParams(c), q: c.req.query("q") });
    return c.json({ ...page, items: page.items.map(artistItemFromRow) });
  });

  app.get("/api/library/artists/letters", (c) => c.json(letterOffsets(artistNames(s.db))));

  /** Owned tracks of one album; the key is a release MBID or a `local:` key. */
  app.get("/api/library/albums/:key", (c) => {
    const key = c.req.param("key");
    const local = parseLocalAlbumKey(key);
    const rows = local
      ? tracksByAlbumTags(s.db, local.artist, local.album)
      : tracksByRelease(s.db, key);
    if (rows.length === 0) return c.json({ error: "not_found" }, 404);
    const first = rows[0];
    const tracks = rows.map(trackItemFromRow);
    return c.json({
      key: local ? localAlbumKey(first.artist, first.album) : key,
      kind: local ? "local" : "release",
      releaseMbid: first.release_mbid,
      releaseGroupMbid: null,
      title: first.album ?? "Unknown album",
      artistName: first.artist ?? "Unknown",
      artistMbid: first.artist_mbid,
      coverUrl: releaseCoverUrl(first.release_mbid),
      year: null,
      availability: "owned",
      ownedCount: tracks.length,
      trackCount: tracks.length,
      tracks,
    });
  });

  app.post("/api/library/scan", async (c) => {
    const result = await scanLibrary(s.db, s.config.LIBRARY_PATH);
    return c.json(result);
  });
}
