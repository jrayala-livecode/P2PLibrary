import type { Hono } from "hono";
import type { AppServices } from "../../app.js";

export function registerLastFmRoutes(app: Hono, s: AppServices) {
  app.get("/api/lastfm/status", (c) => c.json(s.scrobble.status));

  /** Starts the desktop auth dance: open `url`, then POST /api/lastfm/complete with the token. */
  app.post("/api/lastfm/connect", async (c) => {
    if (!s.lastfm.canScrobble) {
      return c.json({ error: "lastfm_not_configured" }, 400);
    }
    try {
      const token = await s.lastfm.authToken();
      return c.json({ token, url: s.lastfm.authUrl(token) });
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : "lastfm_connect_failed" }, 502);
    }
  });

  app.post("/api/lastfm/complete", async (c) => {
    const body = await c.req.json<{ token?: string }>().catch(() => ({} as { token?: string }));
    if (!body.token) return c.json({ error: "token required" }, 400);
    try {
      const session = await s.lastfm.sessionFromToken(body.token);
      s.scrobble.connect(session.key, session.name);
      return c.json({ ok: true, user: session.name });
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : "lastfm_session_failed" }, 502);
    }
  });

  app.post("/api/lastfm/disconnect", (c) => {
    s.scrobble.disconnect();
    return c.json({ ok: true });
  });

  app.post("/api/scrobble/progress", async (c) => {
    const body = await c.req
      .json<{
        recordingMbid?: string;
        artist?: string;
        track?: string;
        album?: string | null;
        durationSec?: number | null;
        positionSec?: number;
      }>()
      .catch(() => ({} as never));
    if (!body.recordingMbid || !body.artist || !body.track || body.positionSec == null) {
      return c.json({ error: "recordingMbid, artist, track, positionSec required" }, 400);
    }
    const result = await s.scrobble.progress({
      recordingMbid: body.recordingMbid,
      artist: body.artist,
      track: body.track,
      album: body.album,
      durationSec: body.durationSec,
      positionSec: body.positionSec,
    });
    return c.json(result);
  });
}
