import type { Hono } from "hono";
import { createReadStream, existsSync, statSync } from "node:fs";
import type { AppServices } from "../app.js";
import { getJsonSetting, setJsonSetting } from "../db/repos/settings.js";
import { listTracks, findByMbid } from "../db/repos/tracks.js";
import { getJob, listJobs } from "../db/repos/jobs.js";
import { recentEvents } from "../db/repos/events.js";
import { deleteReview, getReview, listReview } from "../db/repos/review.js";
import { scanLibrary } from "../library/scanner.js";
import { getJobStatus, resolvePlay } from "../playback/resolver.js";
import { DEFAULT_FORMATS } from "../config.js";
import { promoteToLibrary } from "../validate/promote.js";
import { upsertTrack } from "../db/repos/tracks.js";
import { probeFile } from "../validate/probe.js";
import { Readable } from "node:stream";

export function registerRoutes(app: Hono, s: AppServices) {
  app.get("/api/health", async (c) => {
    const checks: Array<{ name: string; ok: boolean; detail?: string }> = [];
    const libOk = existsSync(s.config.LIBRARY_PATH);
    checks.push({ name: "library_path", ok: libOk, detail: s.config.LIBRARY_PATH });
    const slskdOk = await s.slskd.health();
    checks.push({ name: "slskd", ok: slskdOk, detail: s.config.SLSKD_URL });
    let shares = false;
    if (slskdOk) {
      shares = await s.slskd.hasShares();
      checks.push({
        name: "slskd_shares",
        ok: shares,
        detail: shares ? "shares configured" : "WARNING: no shares — ban risk on Soulseek",
      });
    }
    const ok = checks.every((ch) => ch.name === "slskd_shares" || ch.ok);
    return c.json({ ok, checks });
  });

  app.get("/api/diagnostics", (c) => {
    return c.json({
      events: recentEvents(s.db, 30),
      queue: listJobs(s.db, 30),
    });
  });

  app.get("/api/settings", (c) => {
    return c.json({
      formats: getJsonSetting(s.db, "formats", s.config.formats),
      availableFormats: [...DEFAULT_FORMATS, "opus", "aac", "mp3_low"],
      minBitrate: getJsonSetting(s.db, "minBitrate", s.config.minBitrate),
      libraryPath: s.config.LIBRARY_PATH,
      slskdUrl: s.config.SLSKD_URL,
      slskdCompletedPath: s.config.SLSKD_COMPLETED_PATH,
      shareReminder:
        "slskd must share folders (completed library) to avoid being banned on Soulseek.",
    });
  });

  app.put("/api/settings", async (c) => {
    const body = await c.req.json<{ formats?: string[]; minBitrate?: number }>();
    if (body.formats) setJsonSetting(s.db, "formats", body.formats);
    if (body.minBitrate != null) setJsonSetting(s.db, "minBitrate", body.minBitrate);
    return c.json({ ok: true });
  });

  app.get("/api/search", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    if (!q) return c.json({ artists: [], recordings: [] });
    const result = await s.mb.search(q);
    return c.json(result);
  });

  app.get("/api/artists/:mbid", async (c) => {
    const artist = await s.mb.getArtist(c.req.param("mbid"));
    return c.json(artist);
  });

  app.get("/api/releases/:mbid", async (c) => {
    const release = await s.mb.getRelease(c.req.param("mbid"));
    const owned = new Set(
      release.tracks
        .map((t) => findByMbid(s.db, t.recordingMbid))
        .filter(Boolean)
        .map((t) => t!.recording_mbid),
    );
    return c.json({
      ...release,
      tracks: release.tracks.map((t) => ({
        ...t,
        owned: owned.has(t.recordingMbid),
      })),
    });
  });

  app.post("/api/play", async (c) => {
    const body = await c.req.json<{ recordingMbid: string; releaseMbid?: string }>();
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    const result = await resolvePlay(s.db, s.mb, {
      recordingMbid: body.recordingMbid,
      releaseMbid: body.releaseMbid,
      priority: 10,
    });
    // nudge worker
    void s.worker.tick();
    return c.json(result);
  });

  app.get("/api/jobs/:id", (c) => {
    return c.json(getJobStatus(s.db, c.req.param("id")));
  });

  app.get("/api/queue", (c) => c.json(listJobs(s.db, 100)));

  app.get("/api/library", (c) => c.json(listTracks(s.db, 500)));

  app.post("/api/library/scan", async (c) => {
    const result = await scanLibrary(s.db, s.config.LIBRARY_PATH);
    return c.json(result);
  });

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
    const item = getReview(s.db, id);
    if (!item) return c.json({ error: "not_found" }, 404);
    deleteReview(s.db, id);
    return c.json({ ok: true });
  });

  app.get("/api/media/:mbid", async (c) => {
    const track = findByMbid(s.db, c.req.param("mbid"));
    if (!track || !existsSync(track.path)) return c.json({ error: "not_found" }, 404);
    const st = statSync(track.path);
    const range = c.req.header("range");
    const contentType =
      track.format?.includes("mpeg") || track.path.endsWith(".mp3")
        ? "audio/mpeg"
        : track.path.endsWith(".flac")
          ? "audio/flac"
          : "application/octet-stream";

    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Number(m[2]) : st.size - 1;
        const chunk = end - start + 1;
        const stream = createReadStream(track.path, { start, end });
        return new Response(Readable.toWeb(stream) as any, {
          status: 206,
          headers: {
            "Content-Range": `bytes ${start}-${end}/${st.size}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(chunk),
            "Content-Type": contentType,
          },
        });
      }
    }

    const stream = createReadStream(track.path);
    return new Response(Readable.toWeb(stream) as any, {
      headers: {
        "Content-Length": String(st.size),
        "Accept-Ranges": "bytes",
        "Content-Type": contentType,
      },
    });
  });
}
