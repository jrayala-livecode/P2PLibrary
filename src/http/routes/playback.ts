import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { downloadItemFromJob } from "../../catalog/libraryItems.js";
import { cancelJob, listDownloads, listJobs } from "../../db/repos/jobs.js";
import { findByMbid } from "../../db/repos/tracks.js";
import { getJobStatus, resolvePlay } from "../../playback/resolver.js";
import { enqueueReleaseTracks } from "../../worker/albumEnqueue.js";
import { streamFile } from "../streamFile.js";
import { oneOf } from "../paging.js";

type PlayBody = { recordingMbid?: string; releaseMbid?: string | null };

export function registerPlaybackRoutes(app: Hono, s: AppServices) {
  /** Resolve for immediate playback: owned file, running job, or a new high-priority job. */
  app.post("/api/play", async (c) => {
    const body = await c.req.json<PlayBody>();
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    const result = await resolvePlay(s.db, s.mb, {
      recordingMbid: body.recordingMbid,
      releaseMbid: body.releaseMbid,
      priority: 10,
    });
    void s.worker.tick();
    return c.json(result);
  });

  /** Queue one track for download without playing it. */
  app.post("/api/download", async (c) => {
    const body = await c.req.json<PlayBody>();
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    const result = await resolvePlay(s.db, s.mb, {
      recordingMbid: body.recordingMbid,
      releaseMbid: body.releaseMbid,
      priority: 50,
    });
    void s.worker.tick();
    return c.json(result);
  });

  /** Queue every missing track of a release. */
  app.post("/api/download/release", async (c) => {
    const body = await c.req.json<{ releaseMbid?: string; kind?: string }>();
    if (!body.releaseMbid) return c.json({ error: "releaseMbid required" }, 400);
    const kind = body.kind
      ? oneOf(body.kind, ["release", "release-group"] as const, "release")
      : undefined;
    const queued = await enqueueReleaseTracks(s.db, s.mb, body.releaseMbid, { kind, priority: 60 });
    void s.worker.tick();
    return c.json({ queued });
  });

  app.get("/api/jobs/:id", (c) => c.json(getJobStatus(s.db, c.req.param("id"))));

  /** Stop looking / downloading this song. */
  app.post("/api/jobs/:id/cancel", (c) => {
    const job = cancelJob(s.db, c.req.param("id"));
    if (!job) return c.json({ error: "not_found" }, 404);
    return c.json(downloadItemFromJob(job));
  });

  app.get("/api/queue", (c) => c.json(listJobs(s.db, 100)));
  app.get("/api/downloads", (c) => c.json(listDownloads(s.db).map(downloadItemFromJob)));

  app.get("/api/media/:mbid", (c) => {
    const track = findByMbid(s.db, c.req.param("mbid"));
    if (!track) return c.json({ error: "not_found" }, 404);
    return streamFile(c, track.path);
  });
}
