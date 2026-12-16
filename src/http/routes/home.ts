import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import {
  albumItemFromRow,
  downloadItemFromJob,
  trackItemFromRow,
} from "../../catalog/libraryItems.js";
import { playlistSummary } from "../../catalog/playlistItems.js";
import { addPlay, recentlyPlayed } from "../../db/repos/history.js";
import { listDownloads } from "../../db/repos/jobs.js";
import { libraryCounts, pageAlbums, pageTracks } from "../../db/repos/libraryQueries.js";
import { listPlaylistSummaries } from "../../db/repos/playlists.js";

const ACTIVE = new Set(["queued", "searching", "downloading", "validating"]);

export function registerHomeRoutes(app: Hono, s: AppServices) {
  app.get("/api/home", (c) =>
    c.json({
      counts: libraryCounts(s.db),
      listenAgain: recentlyPlayed(s.db, 20).map(trackItemFromRow),
      recentAlbums: pageAlbums(s.db, { limit: 20, sort: "added" }).items.map(albumItemFromRow),
      recentTracks: pageTracks(s.db, { limit: 12, sort: "added" }).items.map(trackItemFromRow),
      downloads: listDownloads(s.db)
        .filter((j) => ACTIVE.has(j.status))
        .map(downloadItemFromJob),
      playlists: listPlaylistSummaries(s.db).slice(0, 20).map(playlistSummary),
    }),
  );

  app.post("/api/history", async (c) => {
    const body = await c.req.json<{ recordingMbid?: string }>().catch(() => ({}) as never);
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    addPlay(s.db, body.recordingMbid);
    return c.json({ ok: true });
  });
}
