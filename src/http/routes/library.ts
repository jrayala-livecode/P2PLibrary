import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { libraryAlbumDetail } from "../../catalog/albumView.js";
import {
  albumItemFromRow,
  artistItemFromRow,
  letterOffsets,
  trackItemFromRow,
} from "../../catalog/libraryItems.js";
import {
  artistNames,
  pageAlbums,
  pageArtists,
  pageTracks,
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

  /**
   * One album: the whole release with the missing songs marked, or the owned songs alone
   * when the release cannot be looked up or `?owned=1` asks for the quick answer. The key is
   * a release MBID or a `local:` key.
   */
  app.get("/api/library/albums/:key", async (c) => {
    const album = await libraryAlbumDetail(s.db, s.mb, c.req.param("key"), {
      ownedOnly: c.req.query("owned") === "1",
    });
    return album ? c.json(album) : c.json({ error: "not_found" }, 404);
  });

  app.post("/api/library/scan", async (c) => {
    const result = await scanLibrary(s.db, s.config.LIBRARY_PATH);
    return c.json(result);
  });
}
