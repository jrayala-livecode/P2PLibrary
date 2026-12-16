import type { Hono } from "hono";
import { createReadStream, existsSync, statSync } from "node:fs";
import { Readable } from "node:stream";
import type { AppServices } from "../app.js";
import { DEFAULT_FORMATS } from "../config.js";
import { albumAvailability, enrichTrack } from "../catalog/availability.js";
import { getJsonSetting, setJsonSetting } from "../db/repos/settings.js";
import { listTracks, findByMbid, upsertTrack } from "../db/repos/tracks.js";
import { getJob, listJobs } from "../db/repos/jobs.js";
import { recentEvents } from "../db/repos/events.js";
import { deleteReview, getReview, listReview } from "../db/repos/review.js";
import {
  addPlaylistTrack,
  createPlaylist,
  deletePlaylist,
  getPlaylist,
  listPlaylistTracks,
  listPlaylists,
  playlistTrackCount,
  removePlaylistTrack,
  reorderPlaylistTracks,
  updatePlaylist,
} from "../db/repos/playlists.js";
import { scanLibrary } from "../library/scanner.js";
import { getJobStatus, resolvePlay } from "../playback/resolver.js";
import { promoteToLibrary } from "../validate/promote.js";
import { probeFile } from "../validate/probe.js";

export function registerRoutes(app: Hono, s: AppServices) {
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

  app.get("/api/art/release/:mbid", async (c) => {
    const url = await s.art.coverForRelease(c.req.param("mbid"));
    return c.json({ url });
  });

  app.get("/api/art/release-group/:mbid", async (c) => {
    const url = await s.art.coverForReleaseGroup(c.req.param("mbid"));
    return c.json({ url });
  });

  app.get("/api/search", async (c) => {
    const q = c.req.query("q")?.trim() ?? "";
    if (!q) return c.json({ artists: [], recordings: [], albums: [] });
    const result = await s.mb.search(q);
    const recordings = await Promise.all(
      result.recordings.map(async (r) => {
        const coverUrl = r.releaseMbid
          ? await s.art.coverForRelease(r.releaseMbid)
          : null;
        return enrichTrack(s.db, {
          recordingMbid: r.id,
          title: r.title,
          artistName: r.artist,
          artistMbid: r.artistMbid,
          releaseMbid: r.releaseMbid,
          coverUrl,
          durationSec: r.lengthSec,
        });
      }),
    );
    const artists = result.artists.map((a) => ({
      artistMbid: a.id,
      name: a.name,
      imageUrl: null as string | null,
      availability: "missing" as const,
      score: a.score,
    }));
    return c.json({ artists, recordings, albums: [] });
  });

  app.get("/api/artists/:mbid", async (c) => {
    const artist = await s.mb.getArtist(c.req.param("mbid"));
    const topTracks = await Promise.all(
      artist.topRecordings.map((t) =>
        enrichTrack(s.db, {
          recordingMbid: t.id,
          title: t.title,
          artistName: t.artist,
          artistMbid: artist.id,
          durationSec: t.lengthSec,
        }),
      ),
    );
    const releaseGroups = await Promise.all(
      artist.releaseGroups.slice(0, 24).map(async (rg) => {
        const coverUrl = await s.art.coverForReleaseGroup(rg.id);
        return {
          releaseGroupMbid: rg.id,
          title: rg.title,
          primaryType: rg.primaryType,
          coverUrl,
          artistName: artist.name,
          artistMbid: artist.id,
          availability: "missing" as const,
          ownedCount: 0,
          trackCount: 0,
        };
      }),
    );
    return c.json({
      artistMbid: artist.id,
      name: artist.name,
      imageUrl: artist.imageUrl,
      bio: artist.bio,
      topTracks,
      albums: releaseGroups,
      suggestedArtists: artist.suggestedArtists.map((a) => ({
        artistMbid: a.id,
        name: a.name,
        imageUrl: a.imageUrl,
        availability: "missing" as const,
      })),
    });
  });

  app.get("/api/releases/:mbid", async (c) => {
    const release = await s.mb.getRelease(c.req.param("mbid"));
    const coverUrl =
      (await s.art.coverForRelease(release.id)) ??
      (release.releaseGroupMbid
        ? await s.art.coverForReleaseGroup(release.releaseGroupMbid)
        : null);
    const tracks = release.tracks.map((t) =>
      enrichTrack(s.db, {
        recordingMbid: t.recordingMbid,
        title: t.title,
        artistName: release.artist,
        artistMbid: release.artistMbid,
        releaseMbid: release.id,
        releaseGroupMbid: release.releaseGroupMbid,
        coverUrl,
        durationSec: t.lengthSec,
      }),
    );
    const ownedCount = tracks.filter((t) => t.availability === "owned").length;
    return c.json({
      releaseMbid: release.id,
      releaseGroupMbid: release.releaseGroupMbid,
      title: release.title,
      artistName: release.artist,
      artistMbid: release.artistMbid,
      coverUrl,
      availability: albumAvailability(ownedCount, tracks.length),
      ownedCount,
      trackCount: tracks.length,
      tracks,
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
    void s.worker.tick();
    return c.json(result);
  });

  app.get("/api/jobs/:id", (c) => c.json(getJobStatus(s.db, c.req.param("id"))));
  app.get("/api/queue", (c) => c.json(listJobs(s.db, 100)));

  app.get("/api/library", (c) => {
    const rows = listTracks(s.db, 500).filter((t) => t.recording_mbid);
    return c.json(
      rows.map((t) =>
        enrichTrack(s.db, {
          recordingMbid: t.recording_mbid!,
          title: t.title ?? "Untitled",
          artistName: t.artist ?? "Unknown",
          releaseMbid: t.release_mbid,
          durationSec: t.duration_sec,
        }),
      ),
    );
  });

  app.post("/api/library/scan", async (c) => {
    const result = await scanLibrary(s.db, s.config.LIBRARY_PATH);
    return c.json(result);
  });

  // Playlists
  app.get("/api/playlists", (c) => {
    const lists = listPlaylists(s.db).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      trackCount: playlistTrackCount(s.db, p.id),
      updatedAt: p.updated_at,
    }));
    return c.json(lists);
  });

  app.post("/api/playlists", async (c) => {
    const body = await c.req.json<{ name?: string; description?: string }>();
    const pl = createPlaylist(s.db, body.name ?? "New playlist", body.description);
    return c.json(pl, 201);
  });

  app.get("/api/playlists/:id", async (c) => {
    const pl = getPlaylist(s.db, c.req.param("id"));
    if (!pl) return c.json({ error: "not_found" }, 404);
    const tracks = listPlaylistTracks(s.db, pl.id).map((t) =>
      enrichTrack(s.db, {
        recordingMbid: t.recording_mbid,
        title: t.title ?? "Untitled",
        artistName: t.artist_name ?? "Unknown",
        releaseMbid: t.release_mbid,
      }),
    );
    return c.json({
      id: pl.id,
      name: pl.name,
      description: pl.description,
      tracks,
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
    const body = await c.req.json<{
      recordingMbid: string;
      releaseMbid?: string;
      title?: string;
      artistName?: string;
    }>();
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    const added = addPlaylistTrack(s.db, id, {
      recordingMbid: body.recordingMbid,
      releaseMbid: body.releaseMbid,
      title: body.title,
      artistName: body.artistName,
    });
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

  app.post("/api/playlists/:id/play", async (c) => {
    const pl = getPlaylist(s.db, c.req.param("id"));
    if (!pl) return c.json({ error: "not_found" }, 404);
    const body = await c.req.json<{ from?: number }>().catch(() => ({ from: 0 }));
    const tracks = listPlaylistTracks(s.db, pl.id);
    const start = Math.max(0, body.from ?? 0);
    const first = tracks[start];
    if (!first) return c.json({ error: "empty" }, 400);
    const result = await resolvePlay(s.db, s.mb, {
      recordingMbid: first.recording_mbid,
      releaseMbid: first.release_mbid,
      priority: 10,
    });
    void s.worker.tick();
    return c.json({
      ...result,
      playlistId: pl.id,
      queue: tracks.slice(start).map((t) => t.recording_mbid),
    });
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
    if (!getReview(s.db, id)) return c.json({ error: "not_found" }, 404);
    deleteReview(s.db, id);
    return c.json({ ok: true });
  });

  app.get("/api/media/:mbid", async (c) => {
    const track = findByMbid(s.db, c.req.param("mbid"));
    if (!track || !existsSync(track.path)) return c.json({ error: "not_found" }, 404);
    const st = statSync(track.path);
    const range = c.req.header("range");
    const contentType = track.path.endsWith(".mp3")
      ? "audio/mpeg"
      : track.path.endsWith(".flac")
        ? "audio/flac"
        : track.path.endsWith(".wav")
          ? "audio/wav"
          : "application/octet-stream";

    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Number(m[2]) : st.size - 1;
        const stream = createReadStream(track.path, { start, end });
        return new Response(Readable.toWeb(stream) as any, {
          status: 206,
          headers: {
            "Content-Range": `bytes ${start}-${end}/${st.size}`,
            "Accept-Ranges": "bytes",
            "Content-Length": String(end - start + 1),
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
