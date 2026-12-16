import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../../src/db/client.js";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import {
  artistNames,
  libraryCounts,
  ownedAlbumCounts,
  pageAlbums,
  pageArtists,
  pageTracks,
  tracksByAlbumTags,
} from "../../src/db/repos/libraryQueries.js";
import { letterOffsets, localAlbumKey, parseLocalAlbumKey } from "../../src/catalog/libraryItems.js";
import { seedTracks } from "../helpers/testApp.js";

describe("library paging queries", () => {
  let dir: string;
  let db: ReturnType<typeof openDb>;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "p2p-lq-"));
    db = openDb(join(dir, "t.db"));
    seedTracks(db, 250);
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("reports the full total and returns only the requested window", () => {
    const page = pageTracks(db, { offset: 100, limit: 50, sort: "title" });
    expect(page.total).toBe(250);
    expect(page.offset).toBe(100);
    expect(page.items).toHaveLength(50);
    expect(page.items[0].title).toBe("Song 0100");
    expect(page.items[49].title).toBe("Song 0149");
  });

  it("returns a short last page and nothing past the end", () => {
    expect(pageTracks(db, { offset: 240, limit: 100, sort: "title" }).items).toHaveLength(10);
    expect(pageTracks(db, { offset: 250, limit: 100 }).items).toHaveLength(0);
  });

  it("clamps the limit to 200", () => {
    expect(pageTracks(db, { limit: 5000 }).items).toHaveLength(200);
  });

  it("sorts by artist then album then title", () => {
    const items = pageTracks(db, { limit: 31, sort: "artist" }).items;
    expect(items[0].artist).toBe("Artist 000");
    expect(items[29].artist).toBe("Artist 000");
    expect(items[30].artist).toBe("Artist 001");
  });

  it("filters across title, artist and album and keeps the total in step", () => {
    const byTitle = pageTracks(db, { q: "Song 001", sort: "title" });
    expect(byTitle.total).toBe(10);
    expect(pageTracks(db, { q: "artist 003" }).total).toBe(30);
    expect(pageTracks(db, { q: "ALBUM 0007" }).total).toBe(10);
    expect(pageTracks(db, { q: "nothing here" }).total).toBe(0);
  });

  it("treats LIKE wildcards in the filter as literal text", () => {
    upsertTrack(db, { path: "/music/pct.flac", recording_mbid: "rec-pct", title: "100% Pure", status: "ready" });
    expect(pageTracks(db, { q: "100%" }).total).toBe(1);
    expect(pageTracks(db, { q: "%" }).total).toBe(1);
    expect(pageTracks(db, { q: "_" }).total).toBe(0);
  });

  it("ignores tracks without a recording MBID or that are not ready", () => {
    upsertTrack(db, { path: "/music/untagged.flac", title: "Untagged", status: "ready" });
    upsertTrack(db, { path: "/music/bad.flac", recording_mbid: "rec-bad", status: "unreadable" });
    expect(pageTracks(db).total).toBe(250);
  });

  it("groups albums by release with track counts", () => {
    const page = pageAlbums(db, { limit: 10, sort: "title" });
    expect(page.total).toBe(25);
    expect(page.items[0]).toMatchObject({
      release_mbid: "rel-0000",
      album_title: "Album 0000",
      artist_name: "Artist 000",
      track_count: 10,
    });
    expect(pageAlbums(db, { q: "Album 001" }).total).toBe(10);
  });

  it("groups untagged-release albums by artist and album tags", () => {
    for (const n of [1, 2]) {
      upsertTrack(db, {
        path: `/music/local-${n}.flac`,
        recording_mbid: `rec-local-${n}`,
        title: `Local ${n}`,
        artist: "Local Artist",
        album: "Local Album",
        status: "ready",
      });
    }
    const local = pageAlbums(db, { q: "Local Album" });
    expect(local.total).toBe(1);
    expect(local.items[0]).toMatchObject({ release_mbid: null, track_count: 2 });
    const key = localAlbumKey("Local Artist", "Local Album");
    expect(parseLocalAlbumKey(key)).toEqual({ artist: "Local Artist", album: "Local Album" });
    expect(tracksByAlbumTags(db, "Local Artist", "Local Album")).toHaveLength(2);
  });

  it("groups artists case-insensitively with track and album counts", () => {
    upsertTrack(db, {
      path: "/music/case.flac",
      recording_mbid: "rec-case",
      title: "Case",
      artist: "ARTIST 000",
      album: "Album 0000",
      release_mbid: "rel-0000",
      status: "ready",
    });
    const page = pageArtists(db, { limit: 5 });
    expect(page.total).toBe(9);
    expect(page.items[0]).toMatchObject({ artist_mbid: "art-000", track_count: 31, album_count: 3 });
  });

  it("counts the library and owned albums per artist", () => {
    expect(libraryCounts(db)).toEqual({ tracks: 250, albums: 25, artists: 9 });
    const owned = ownedAlbumCounts(db, "art-000", "Artist 000");
    expect(owned.get("album 0001")).toBe(10);
    expect(owned.size).toBe(3);
  });

  it("builds jump-bar offsets in list order", () => {
    expect(artistNames(db)).toHaveLength(9);
    expect(letterOffsets(["2Pac", "Abba", "air", "Beck", "Éric", "Zed"])).toEqual([
      { letter: "#", offset: 0 },
      { letter: "A", offset: 1 },
      { letter: "B", offset: 3 },
      { letter: "Z", offset: 5 },
    ]);
  });
});
