import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { monitorDownloads } from "../../catalog/downloadMonitor.js";
import { listEnded, listQueued } from "../../db/repos/jobs.js";
import { diskSpace } from "../../system/diskSpace.js";

const SHOWN = 30;

export function registerMonitorRoutes(app: Hono, s: AppServices) {
  /** Everything the Downloads page shows, in one read. */
  app.get("/api/monitor", async (c) => {
    const [disk, soulseekOk] = await Promise.all([
      diskSpace(s.config.LIBRARY_PATH),
      s.slskd.health(),
    ]);
    const lists = monitorDownloads(listQueued(s.db), listEnded(s.db));
    return c.json({
      ...lists,
      failed: lists.failed.slice(0, SHOWN),
      finished: lists.finished.slice(0, SHOWN),
      disk,
      soulseekOk,
    });
  });
}
