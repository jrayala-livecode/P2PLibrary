import type { Hono } from "hono";
import { statSync } from "node:fs";
import type { AppServices } from "../../app.js";
import { deleteReview, getReview, listReview } from "../../db/repos/review.js";
import { upsertTrack } from "../../db/repos/tracks.js";
import { promoteToLibrary } from "../../validate/promote.js";
import { probeFile } from "../../validate/probe.js";

export function registerReviewRoutes(app: Hono, s: AppServices) {
  app.get("/api/review", (c) => c.json(listReview(s.db)));

  app.post("/api/review/:id/confirm", async (c) => {
    const id = Number(c.req.param("id"));
    const item = getReview(s.db, id);
    if (!item) return c.json({ error: "not_found" }, 404);
    const body = (await c.req.json().catch(() => ({}))) as { recordingMbid?: string };
    const mbid = body.recordingMbid || item.suggested_mbid;
    if (!mbid) return c.json({ error: "mbid_required" }, 400);
    const probe = await probeFile(item.path);
    const dest = promoteToLibrary({
      sourcePath: item.path,
      libraryPath: s.config.LIBRARY_PATH,
      artist: item.artist || probe.artist || "Unknown",
      album: item.album || probe.album || "Unknown",
      title: item.title || probe.title || mbid,
    });
    const st = statSync(dest);
    upsertTrack(s.db, {
      path: dest,
      recording_mbid: mbid,
      title: item.title || probe.title,
      artist: item.artist || probe.artist,
      album: item.album || probe.album,
      duration_sec: probe.durationSec,
      format: probe.format,
      bitrate: probe.bitrate,
      size: st.size,
      mtime_ms: st.mtimeMs,
      status: "ready",
    });
    deleteReview(s.db, id);
    return c.json({ ok: true, path: dest });
  });

  app.post("/api/review/:id/discard", (c) => {
    const id = Number(c.req.param("id"));
    if (!getReview(s.db, id)) return c.json({ error: "not_found" }, 404);
    deleteReview(s.db, id);
    return c.json({ ok: true });
  });
}
