import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { enrichTracks } from "../../catalog/availability.js";
import { playlistEntryInput, playlistSummary } from "../../catalog/playlistItems.js";
import {
  addPlaylistTrack,
  addPlaylistTracks,
  createPlaylist,
  deletePlaylist,
  getPlaylist,
  listPlaylistSummaries,
  movePlaylistTrack,
  pagePlaylistTracks,
  playlistTrackCount,
  removePlaylistTrack,
  reorderPlaylistTracks,
  updatePlaylist,
} from "../../db/repos/playlists.js";
import { pageParams } from "../paging.js";

const MAX_BULK = 2000;

type AddBody = {
  /** Several tracks at once; the single-track fields are ignored when this is set. */
  tracks?: AddBody[];
  recordingMbid?: string;
  releaseMbid?: string | null;
  title?: string;
  artistName?: string;
  artistMbid?: string | null;
  durationSec?: number | null;
};

export function registerPlaylistRoutes(app: Hono, s: AppServices) {
  app.get("/api/playlists", (c) => c.json(listPlaylistSummaries(s.db).map(playlistSummary)));

  app.post("/api/playlists", async (c) => {
    const body = await c.req.json<{ name?: string; description?: string }>();
    const pl = createPlaylist(s.db, body.name ?? "New playlist", body.description);
    return c.json(pl, 201);
  });

  app.get("/api/playlists/:id", (c) => {
    const id = c.req.param("id");
    const row = listPlaylistSummaries(s.db).find((p) => p.id === id);
    if (!row) return c.json({ error: "not_found" }, 404);
    return c.json(playlistSummary(row));
  });

  app.get("/api/playlists/:id/tracks", (c) => {
    const id = c.req.param("id");
    if (!getPlaylist(s.db, id)) return c.json({ error: "not_found" }, 404);
    const { offset, limit } = pageParams(c);
    const rows = pagePlaylistTracks(s.db, id, offset, limit);
    return c.json({
      total: playlistTrackCount(s.db, id),
      offset,
      items: enrichTracks(s.db, rows.map(playlistEntryInput)),
    });
  });

  app.patch("/api/playlists/:id", async (c) => {
    const body = await c.req.json<{ name?: string; description?: string | null }>();
    const pl = updatePlaylist(s.db, c.req.param("id"), body);
    if (!pl) return c.json({ error: "not_found" }, 404);
    return c.json(pl);
  });

  app.delete("/api/playlists/:id", (c) => {
    deletePlaylist(s.db, c.req.param("id"));
    return c.json({ ok: true });
  });

  app.post("/api/playlists/:id/tracks", async (c) => {
    const id = c.req.param("id");
    if (!getPlaylist(s.db, id)) return c.json({ error: "not_found" }, 404);
    const body = await c.req.json<AddBody>();
    if (Array.isArray(body.tracks)) {
      const tracks = body.tracks
        .slice(0, MAX_BULK)
        .flatMap((t) => (t.recordingMbid ? [{ ...t, recordingMbid: t.recordingMbid }] : []));
      return c.json({ ok: true, ...addPlaylistTracks(s.db, id, tracks) });
    }
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    const added = addPlaylistTrack(s.db, id, { ...body, recordingMbid: body.recordingMbid });
    return c.json({ ok: true, added });
  });

  app.delete("/api/playlists/:id/tracks/:recordingMbid", (c) => {
    removePlaylistTrack(s.db, c.req.param("id"), c.req.param("recordingMbid"));
    return c.json({ ok: true });
  });

  app.put("/api/playlists/:id/tracks/order", async (c) => {
    const body = await c.req.json<{ recordingMbids: string[] }>();
    reorderPlaylistTracks(s.db, c.req.param("id"), body.recordingMbids ?? []);
    return c.json({ ok: true });
  });

  /** Single-entry move, so a paged client never needs the full order. */
  app.put("/api/playlists/:id/tracks/move", async (c) => {
    const body = await c.req.json<{ recordingMbid?: string; toIndex?: number }>();
    if (!body.recordingMbid || body.toIndex == null) {
      return c.json({ error: "recordingMbid and toIndex required" }, 400);
    }
    const moved = movePlaylistTrack(s.db, c.req.param("id"), body.recordingMbid, body.toIndex);
    return moved ? c.json({ ok: true }) : c.json({ error: "not_found" }, 404);
  });
}
