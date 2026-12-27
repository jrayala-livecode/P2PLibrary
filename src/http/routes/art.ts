import type { Context, Hono } from "hono";
import type { AppServices } from "../../app.js";
import type { ArtFile } from "../../discovery/artwork.js";

/** Serve cached bytes (or 404). Long browser cache — disk is the source of truth. */
function imageResponse(c: Context, file: ArtFile | null) {
  if (!file) {
    c.header("Cache-Control", "public, max-age=600");
    return c.body(null, 404);
  }
  c.header("Content-Type", file.contentType);
  c.header("Cache-Control", "public, max-age=604800, immutable");
  return c.body(new Uint8Array(file.body));
}

export function registerArtRoutes(app: Hono, s: AppServices) {
  app.get("/api/art/release/:mbid", async (c) =>
    imageResponse(c, await s.art.getRelease(c.req.param("mbid"))),
  );

  app.get("/api/art/release-group/:mbid", async (c) =>
    imageResponse(c, await s.art.getReleaseGroup(c.req.param("mbid"))),
  );

  app.get("/api/art/artist/:mbid", async (c) => {
    const name = c.req.query("name");
    return imageResponse(c, await s.art.getArtist(c.req.param("mbid"), { name }));
  });
}
