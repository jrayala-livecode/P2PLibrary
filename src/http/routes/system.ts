import type { Hono } from "hono";
import { existsSync } from "node:fs";
import type { AppServices } from "../../app.js";
import { DEFAULT_FORMATS } from "../../config.js";
import { getJsonSetting, setJsonSetting } from "../../db/repos/settings.js";
import { listJobs } from "../../db/repos/jobs.js";
import { recentEvents } from "../../db/repos/events.js";

export function registerSystemRoutes(app: Hono, s: AppServices) {
  app.get("/api/health", async (c) => {
    const checks: Array<{ name: string; ok: boolean; detail?: string }> = [];
    checks.push({
      name: "library_path",
      ok: existsSync(s.config.LIBRARY_PATH),
      detail: s.config.LIBRARY_PATH,
    });
    const slskdOk = await s.slskd.health();
    checks.push({ name: "slskd", ok: slskdOk, detail: s.config.SLSKD_URL });
    if (slskdOk) {
      const shares = await s.slskd.hasShares();
      checks.push({
        name: "slskd_shares",
        ok: shares,
        detail: shares ? "shares configured" : "WARNING: no shares — ban risk on Soulseek",
      });
    }
    const ok = checks.every((ch) => ch.name === "slskd_shares" || ch.ok);
    return c.json({ ok, checks });
  });

  app.get("/api/diagnostics", (c) =>
    c.json({ events: recentEvents(s.db, 30), queue: listJobs(s.db, 30) }),
  );

  app.get("/api/settings", (c) =>
    c.json({
      formats: getJsonSetting(s.db, "formats", s.config.formats),
      availableFormats: [...DEFAULT_FORMATS, "opus", "aac", "mp3_low", "wav"],
      minBitrate: getJsonSetting(s.db, "minBitrate", s.config.minBitrate),
      libraryPath: s.config.LIBRARY_PATH,
      slskdUrl: s.config.SLSKD_URL,
      slskdCompletedPath: s.config.SLSKD_COMPLETED_PATH,
      desktop: process.env.P2P_DESKTOP === "1",
      shareReminder:
        "slskd must share folders (completed library) to avoid being banned on Soulseek.",
    }),
  );

  app.put("/api/settings", async (c) => {
    const body = await c.req.json<{ formats?: string[]; minBitrate?: number }>();
    if (body.formats) setJsonSetting(s.db, "formats", body.formats);
    if (body.minBitrate != null) setJsonSetting(s.db, "minBitrate", body.minBitrate);
    return c.json({ ok: true });
  });
}
