import type { Context, Hono } from "hono";
import type { AppServices } from "../../app.js";

/** Redirect to the image, so the endpoint can be used directly as an `img src`. */
function imageRedirect(c: Context, url: string | null) {
  if (!url) {
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(null, 404);
  }
  c.header("Cache-Control", "public, max-age=86400");
  return c.redirect(url, 302);
}

export function registerArtRoutes(app: Hono, s: AppServices) {
  app.get("/api/art/release/:mbid", async (c) =>
    imageRedirect(c, await s.art.coverForRelease(c.req.param("mbid"))),
  );

  app.get("/api/art/release-group/:mbid", async (c) =>
    imageRedirect(c, await s.art.coverForReleaseGroup(c.req.param("mbid"))),
  );

  app.get("/api/art/artist/:mbid", (c) =>
    imageRedirect(c, s.mb.cachedArtistImage(c.req.param("mbid"))),
  );
}
