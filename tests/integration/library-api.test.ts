import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, seedTracks } from "../helpers/testApp.js";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const recordings = Array.from({ length: 130 }, (_, i) => ({
  id: `mb-${String(i).padStart(3, "0")}`,
  title: `Pager Song ${String(i).padStart(3, "0")}`,
  artist: "Pager Band",
  artistMbid: "art-pager",
  lengthSec: 200,
  score: 100,
  releaseMbid: "rel-pager",
}));

const mbData = {
  artists: [{ id: "art-pager", name: "Pager Band", score: 100, imageUrl: "https://img.test/pager.jpg" }],
  recordings,
  releases: {
    "rel-pager": {
      id: "rel-pager",
      title: "Pager Album",
      artist: "Pager Band",
      artistMbid: "art-pager",
      releaseGroupMbid: "rg-pager",
      year: "2001",
      tracks: recordings.slice(0, 3).map((r, i) => ({
        recordingMbid: r.id,
        title: r.title,
        lengthSec: 200,
        position: i + 1,
      })),
    },
  },
};

describe("paged library and search API", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp(mbData);
    seedTracks(t.db, 250);
  });

  afterEach(() => t.close());

  it("pages library tracks with total, offset and owned items", async () => {
    const page = await t.get("/api/library/tracks?offset=200&limit=100&sort=title");
    expect(page.total).toBe(250);
    expect(page.offset).toBe(200);
    expect(page.items).toHaveLength(50);
    expect(page.items[0]).toMatchObject({
      recordingMbid: "rec-0200",
      title: "Song 0200",
      artistMbid: "art-006",
      albumTitle: "Album 0020",
      coverUrl: "/api/art/release/rel-0020",
      availability: "owned",
    });
  });

  it("applies the filter and falls back to the default sort on bad input", async () => {
    expect((await t.get("/api/library/tracks?q=Song%20002")).total).toBe(10);
    expect((await t.get("/api/library/tracks?sort=bogus&limit=1")).items).toHaveLength(1);
  });

  it("pages albums and artists and serves the jump bar", async () => {
    const albums = await t.get("/api/library/albums?sort=title&limit=5&offset=20");
    expect(albums.total).toBe(25);
    expect(albums.items[0]).toMatchObject({ key: "rel-0020", kind: "release", trackCount: 10 });
    const artists = await t.get("/api/library/artists?limit=3");
    expect(artists.total).toBe(9);
    expect(artists.items[0]).toMatchObject({ name: "Artist 000", trackCount: 30, albumCount: 3 });
    expect(await t.get("/api/library/artists/letters")).toEqual([{ letter: "A", offset: 0 }]);
  });

  it("returns one library album by release key and 404s on unknown keys", async () => {
    const album = await t.get("/api/library/albums/rel-0003");
    expect(album).toMatchObject({ title: "Album 0003", ownedCount: 10, availability: "owned" });
    expect(album.tracks).toHaveLength(10);
    expect((await t.app.request("/api/library/albums/nope")).status).toBe(404);
  });

  it("passes the offset through to MusicBrainz for song search", async () => {
    const first = await t.get("/api/search/songs?q=pager&limit=100");
    expect(first.total).toBe(130);
    expect(first.items).toHaveLength(100);
    const second = await t.get("/api/search/songs?q=pager&limit=100&offset=100");
    expect(second.items).toHaveLength(30);
    expect(second.items[0]).toMatchObject({
      recordingMbid: "mb-100",
      availability: "missing",
      albumTitle: "Pager Album",
    });
    expect((await t.get("/api/search/songs?q=")).total).toBe(0);
  });

  it("searches albums and artists", async () => {
    const albums = await t.get("/api/search/albums?q=pager");
    expect(albums.items[0]).toMatchObject({
      key: "rg-pager",
      kind: "release-group",
      year: "2001",
      coverUrl: "/api/art/release-group/rg-pager",
    });
    const artists = await t.get("/api/search/artists?q=pager");
    expect(artists.items[0]).toMatchObject({ artistMbid: "art-pager", name: "Pager Band" });
  });

  it("resolves a release by its release-group id with per-track availability", async () => {
    const release = await t.get("/api/releases/rg-pager?kind=release-group");
    expect(release).toMatchObject({ releaseMbid: "rel-pager", trackCount: 3, availability: "missing" });
    expect(release.tracks.map((x: any) => x.availability)).toEqual(["missing", "missing", "missing"]);
  });

  it("serves cached art bytes and 404s when there is no image", async () => {
    const hit = await t.app.request("/api/art/release/rel-1");
    expect(hit.status).toBe(200);
    expect(hit.headers.get("content-type")).toMatch(/image\//);
    expect((await hit.arrayBuffer()).byteLength).toBeGreaterThan(20);
    expect((await t.app.request("/api/art/release-group/rg-1")).status).toBe(404);
    expect((await t.app.request("/api/art/artist/art-pager")).status).toBe(200);
    expect((await t.app.request("/api/art/artist/unknown")).status).toBe(404);
  });

  it("builds home shelves from history, recent additions and playlists", async () => {
    await t.send("POST", "/api/history", { recordingMbid: "rec-0005" });
    await t.send("POST", "/api/history", { recordingMbid: "rec-0009" });
    await t.send("POST", "/api/history", { recordingMbid: "rec-0005" });
    await t.send("POST", "/api/history", { recordingMbid: "not-owned" });
    await t.send("POST", "/api/playlists", { name: "Mix" });
    const home = await t.get("/api/home");
    expect(home.counts).toEqual({ tracks: 250, albums: 25, artists: 9 });
    expect(home.listenAgain.map((x: any) => x.recordingMbid)).toEqual(["rec-0005", "rec-0009"]);
    expect(home.recentAlbums).toHaveLength(20);
    expect(home.playlists[0]).toMatchObject({ name: "Mix", trackCount: 0 });
    expect(home.downloads).toEqual([]);
    expect((await t.send("POST", "/api/history", {})).status).toBe(400);
  });

  it("pages, moves and removes playlist tracks", async () => {
    const pl = await (await t.send("POST", "/api/playlists", { name: "Paged" })).json();
    for (const id of ["rec-0001", "mb-000", "rec-0002"]) {
      await t.send("POST", `/api/playlists/${pl.id}/tracks`, {
        recordingMbid: id,
        title: id,
        artistName: "X",
        durationSec: 99,
        releaseMbid: "rel-x",
      });
    }
    const page = await t.get(`/api/playlists/${pl.id}/tracks?offset=1&limit=1`);
    expect(page.total).toBe(3);
    expect(page.items[0]).toMatchObject({ recordingMbid: "mb-000", availability: "missing", durationSec: 99 });

    await t.send("PUT", `/api/playlists/${pl.id}/tracks/move`, { recordingMbid: "rec-0002", toIndex: 0 });
    const order = async () =>
      (await t.get(`/api/playlists/${pl.id}/tracks`)).items.map((x: any) => x.recordingMbid);
    expect(await order()).toEqual(["rec-0002", "rec-0001", "mb-000"]);

    await t.send("DELETE", `/api/playlists/${pl.id}/tracks/rec-0001`);
    expect(await order()).toEqual(["rec-0002", "mb-000"]);
    const summary = await t.get("/api/playlists");
    expect(summary[0]).toMatchObject({ trackCount: 2, coverUrl: "/api/art/release/rel-x" });
  });

  it("queues a single download and a whole release without duplicating jobs", async () => {
    const one = await (await t.send("POST", "/api/download", { recordingMbid: "mb-000" })).json();
    expect(one.status).toBe("queued");
    const rest = await (await t.send("POST", "/api/download/release", { releaseMbid: "rel-pager" })).json();
    expect(rest.queued).toBe(2);
    const downloads = await t.get("/api/downloads");
    expect(downloads).toHaveLength(3);
    const songs = await t.get("/api/search/songs?q=pager&limit=4");
    expect(songs.items.map((x: any) => x.availability)).toEqual(["queued", "queued", "queued", "missing"]);
  });
});

describe("when MusicBrainz is unavailable", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp(mbData);
  });

  afterEach(() => t.close());

  it("answers 503 with Retry-After instead of a bare 500", async () => {
    for (const path of [
      "/api/search/songs?q=pager",
      "/api/search/albums?q=pager",
      "/api/search/artists?q=pager",
      "/api/artists/art-pager",
      "/api/releases/rel-pager",
    ]) {
      t.mb.failNext(1);
      const res = await t.app.request(path);
      expect(res.status, path).toBe(503);
      expect(res.headers.get("retry-after"), path).toBe("1");
      expect(await res.json(), path).toEqual({ error: "musicbrainz_unavailable" });
      expect((await t.app.request(path)).status, path).toBe(200);
    }
  });

  it("answers 404 for a release MusicBrainz does not have", async () => {
    const res = await t.app.request("/api/releases/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });

  it("does not queue a download it could not look up", async () => {
    const jobs = () => (t.db.prepare("SELECT COUNT(*) AS c FROM jobs").get() as { c: number }).c;
    for (const path of ["/api/play", "/api/download"]) {
      t.mb.failNext(1);
      const res = await t.send("POST", path, { recordingMbid: "mb-005" });
      expect(res.status, path).toBe(503);
      expect(jobs(), path).toBe(0);
    }
    t.mb.failNext(1);
    const album = await t.send("POST", "/api/download/release", { releaseMbid: "rel-pager" });
    expect(album.status).toBe(503);
    expect(jobs()).toBe(0);

    const ok = await t.send("POST", "/api/download", { recordingMbid: "mb-005" });
    expect(ok.status).toBe(200);
    expect(jobs()).toBe(1);
  });
});
