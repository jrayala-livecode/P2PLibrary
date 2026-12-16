import type { Hono } from "hono";
import { isNotFound, isUnavailable } from "../discovery/mbErrors.js";

/** Turns MusicBrainz failures into answers the UI can act on, instead of a bare 500. */
export function registerUpstreamErrors(app: Hono) {
  app.onError((err, c) => {
    if (isUnavailable(err)) {
      c.header("Retry-After", String(Math.max(1, Math.ceil(err.retryAfterSec))));
      return c.json({ error: "musicbrainz_unavailable" }, 503);
    }
    if (isNotFound(err)) return c.json({ error: "not_found" }, 404);
    console.error(err);
    return c.json({ error: "internal" }, 500);
  });
}
