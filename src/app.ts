import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { AppConfig } from "./config.js";
import { openDb, type Db } from "./db/client.js";
import { HttpMusicBrainz, type MusicBrainzClient } from "./discovery/musicbrainz.js";
import { ArtworkService } from "./discovery/artwork.js";
import { HttpSlskdClient, type SlskdClient } from "./download/slskdClient.js";
import { QueueWorker } from "./worker/queueWorker.js";
import { registerRoutes } from "./http/routes.js";
import { watchLibrary } from "./library/watcher.js";
import { scanLibrary } from "./library/scanner.js";
import { getJsonSetting, setJsonSetting } from "./db/repos/settings.js";

export type AppServices = {
  config: AppConfig;
  db: Db;
  mb: MusicBrainzClient;
  slskd: SlskdClient;
  worker: QueueWorker;
  art: ArtworkService;
};

export type CreateAppOptions = {
  config: AppConfig;
  mb?: MusicBrainzClient;
  slskd?: SlskdClient;
  art?: ArtworkService;
  skipWorker?: boolean;
  skipWatch?: boolean;
  skipInitialScan?: boolean;
  skipStatic?: boolean;
};

export async function createApp(opts: CreateAppOptions) {
  const { config } = opts;
  const db = openDb(config.dbPath);

  if (!getJsonSetting(db, "formats", null as any)) {
    setJsonSetting(db, "formats", config.formats);
  }
  if (getJsonSetting(db, "minBitrate", null as any) == null) {
    setJsonSetting(db, "minBitrate", config.minBitrate);
  }

  const mb =
    opts.mb ??
    new HttpMusicBrainz(db, config.userAgent);
  const slskd =
    opts.slskd ??
    new HttpSlskdClient(config.SLSKD_URL, config.SLSKD_API_KEY);
  const art = opts.art ?? new ArtworkService(db, config.userAgent);

  const worker = new QueueWorker(db, config, slskd, mb);
  if (!opts.skipWorker) worker.start();

  if (!opts.skipInitialScan) {
    void scanLibrary(db, config.LIBRARY_PATH);
  }
  const watcher = opts.skipWatch
    ? { close: async () => {} }
    : watchLibrary(db, config.LIBRARY_PATH);

  const services: AppServices = { config, db, mb, slskd, worker, art };
  const app = new Hono();
  registerRoutes(app, services);

  const mountStatic = () => {
    const uiDist = resolve(process.cwd(), "dist/ui");
    if (!existsSync(uiDist)) return;
    app.use("/*", serveStatic({ root: uiDist }));
    app.get("*", serveStatic({ path: resolve(uiDist, "index.html") }));
  };

  if (!opts.skipStatic) mountStatic();

  return {
    app,
    services,
    mountStatic,
    async close() {
      worker.stop();
      await watcher.close();
      db.close();
    },
  };
}
