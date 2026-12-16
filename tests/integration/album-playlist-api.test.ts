import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import { createTestApp } from "../helpers/testApp.js";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const mbData = {
  releases: {
    "rel-a": {
      id: "rel-a",
      title: "Album A",
      artist: "Band",
      artistMbid: "art-band",
      releaseGroupMbid: "rg-a",
      year: "1999",
      tracks: ["One", "Two", "Three", "Four"].map((title, i) => ({
        recordingMbid: `mb-${i + 1}`,
        title,
        lengthSec: 100 + i,
        position: i + 1,
      })),
    },
  },
};

function own(t: TestApp, recording: string, title: string, release: string | null = "rel-a") {
  upsertTrack(t.db, {
    path: `/music/${recording}.flac`,
    recording_mbid: recording,
    release_mbid: release,
    title,
    artist: "Band",
    artist_mbid: "art-band",
    album: "Album A",
    duration_sec: 222,
    status: "ready",
  });
}

describe("library album merged with the MusicBrainz tracklist", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp(mbData);
    own(t, "mb-1", "One");
    own(t, "other-take", "three"); // another recording of track 3
    own(t, "bonus", "Hidden Bonus");
  });

  afterEach(() => t.close());

  it("lists the whole release in order, missing songs included", async () => {
    const album = await t.get("/api/library/albums/rel-a");
    expect(album).toMatchObject({
      complete: true,
      incompleteReason: null,
      title: "Album A",
      year: "1999",
      trackCount: 4,
      ownedCount: 2,
      availability: "partial",
    });
    expect(album.tracks.map((x: any) => [x.title, x.availability])).toEqual([
      ["One", "owned"],
      ["Two", "missing"],
      ["Three", "owned"],
      ["Four", "missing"],
    ]);
    // The title match plays the owned file, and takes its duration.
    expect(album.tracks[2]).toMatchObject({ recordingMbid: "other-take", durationSec: 222 });
    expect(album.tracks[1]).toMatchObject({ recordingMbid: "mb-2", releaseMbid: "rel-a" });
    expect(album.extraTracks.map((x: any) => x.title)).toEqual(["Hidden Bonus"]);
  });

  it("answers at once with the owned songs when asked for owned=1", async () => {
    t.mb.failNext(5);
    const album = await t.get("/api/library/albums/rel-a?owned=1");
    expect(album).toMatchObject({ complete: false, incompleteReason: "loading", trackCount: 3 });
    expect(album.tracks.every((x: any) => x.availability === "owned")).toBe(true);
  });

  it("falls back to the owned songs while MusicBrainz is busy", async () => {
    t.mb.failNext(1);
    const res = await t.app.request("/api/library/albums/rel-a");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ complete: false, incompleteReason: "busy", trackCount: 3 });
    expect(await t.get("/api/library/albums/rel-a")).toMatchObject({ complete: true, trackCount: 4 });
  });

  it("says why when MusicBrainz does not know the release or the files are untagged", async () => {
    own(t, "solo", "Solo", "rel-unknown");
    expect(await t.get("/api/library/albums/rel-unknown")).toMatchObject({
      complete: false,
      incompleteReason: "unknown",
      trackCount: 1,
    });
    own(t, "loose", "Loose", null);
    const albums = await t.get("/api/library/albums?limit=50");
    const local = albums.items.find((a: any) => a.kind === "local");
    expect(await t.get(`/api/library/albums/${encodeURIComponent(local.key)}`)).toMatchObject({
      complete: false,
      incompleteReason: "untagged",
    });
  });

  it("is 503 for a busy lookup with nothing owned, and 404 for an unknown key", async () => {
    t.db.prepare("DELETE FROM tracks").run();
    t.mb.failNext(1);
    expect((await t.app.request("/api/library/albums/rel-a")).status).toBe(503);
    expect(await t.get("/api/library/albums/rel-a")).toMatchObject({ ownedCount: 0, trackCount: 4 });
    expect((await t.app.request("/api/library/albums/nope")).status).toBe(404);
    expect((await t.app.request("/api/library/albums/rel-a?owned=1")).status).toBe(404);
  });

  it("marks owned songs on the release endpoint the same way", async () => {
    const release = await t.get("/api/releases/rg-a?kind=release-group");
    expect(release).toMatchObject({ complete: true, ownedCount: 2 });
    expect(release.extraTracks).toHaveLength(1);
  });
});

describe("adding many songs to a playlist", () => {
  let t: TestApp;
  const track = (id: string) => ({ recordingMbid: id, title: id, artistName: "Band" });

  beforeEach(async () => {
    t = await createTestApp(mbData);
  });

  afterEach(() => t.close());

  it("appends in order and skips songs that are already there", async () => {
    const pl = await (await t.send("POST", "/api/playlists", { name: "Bulk" })).json();
    const url = `/api/playlists/${pl.id}/tracks`;
    const first = await (await t.send("POST", url, { tracks: [track("a"), track("b")] })).json();
    expect(first).toMatchObject({ added: 2, skipped: 0 });
    const second = await t.send("POST", url, { tracks: [track("b"), track("c"), track("c"), {}] });
    expect(await second.json()).toMatchObject({ added: 1, skipped: 2 });
    const page = await t.get(url);
    expect(page.items.map((x: any) => x.recordingMbid)).toEqual(["a", "b", "c"]);
  });

  it("still takes a single song, and 404s for a playlist that does not exist", async () => {
    const pl = await (await t.send("POST", "/api/playlists", { name: "One" })).json();
    const url = `/api/playlists/${pl.id}/tracks`;
    expect(await (await t.send("POST", url, track("a"))).json()).toMatchObject({ added: true });
    expect(await (await t.send("POST", url, track("a"))).json()).toMatchObject({ added: false });
    expect((await t.send("POST", "/api/playlists/nope/tracks", { tracks: [track("a")] })).status).toBe(404);
  });
});

describe("download monitor", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp({
      recordings: ["one", "two", "three"].map((id) => ({
        id,
        title: `Song ${id}`,
        artist: "Band",
        lengthSec: 100,
        score: 100,
      })),
    });
  });

  afterEach(() => t.close());

  it("reports downloads by state, disk space and the Soulseek connection", async () => {
    for (const id of ["one", "two", "three"]) await t.send("POST", "/api/download", { recordingMbid: id });
    const set = (id: string, status: string, error: string | null = null) =>
      t.db.prepare("UPDATE jobs SET status = ?, error = ? WHERE recording_mbid = ?").run(status, error, id);
    set("two", "failed", "no_candidates");
    set("three", "ready");

    const monitor = await t.get("/api/monitor");
    expect(monitor.active.map((d: any) => [d.title, d.status])).toEqual([["Song one", "queued"]]);
    expect(monitor.failed.map((d: any) => [d.title, d.error])).toEqual([["Song two", "no_candidates"]]);
    expect(monitor.finished.map((d: any) => d.title)).toEqual(["Song three"]);
    expect(monitor.finished[0].endedAt).toMatch(/^\d{4}-\d\d-\d\dT[\d:]+Z$/);
    expect(monitor.soulseekOk).toBe(true);
    expect(monitor.disk.totalBytes).toBeGreaterThan(0);
    expect(monitor.disk.freeBytes).toBeLessThanOrEqual(monitor.disk.totalBytes);

    // Retrying the failed song moves it back to the active list.
    await t.send("POST", "/api/download", { recordingMbid: "two" });
    const again = await t.get("/api/monitor");
    expect(again.failed).toEqual([]);
    expect(again.active).toHaveLength(2);
  });
});
