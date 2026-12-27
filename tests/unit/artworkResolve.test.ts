import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../../src/db/client.js";
import { ArtworkService } from "../../src/discovery/artwork.js";
import { FakeLastFm } from "../../src/discovery/fakeLastFm.js";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xd9, 0x00, 0x01, 0x02, 0x03]);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function imageResponse(buf = JPEG) {
  return new Response(buf, { status: 200, headers: { "Content-Type": "image/jpeg" } });
}

describe("ArtworkService multi-source + disk", () => {
  let root: string;
  let db: ReturnType<typeof openDb>;
  let fetches: string[];

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "art-svc-"));
    db = openDb(join(root, "t.db"));
    fetches = [];
  });

  afterEach(() => {
    db.close();
    rmSync(root, { recursive: true, force: true });
  });

  it("falls back from CAA miss to Last.fm and caches on disk", async () => {
    const lastfm = new FakeLastFm({
      albumImages: { "rel-1": "https://lf.test/cover.jpg" },
    });
    const fetchFn: typeof fetch = async (input) => {
      const url = String(input);
      fetches.push(url);
      if (url.includes("coverartarchive.org")) return new Response(null, { status: 404 });
      if (url.includes("lf.test/cover.jpg")) return imageResponse();
      return new Response(null, { status: 404 });
    };
    const art = new ArtworkService({
      db,
      userAgent: "test",
      artDir: join(root, "art"),
      lastfm,
      fetchFn,
    });

    const first = await art.getRelease("rel-1");
    expect(first?.body.equals(JPEG)).toBe(true);
    expect(existsSync(join(root, "art", "release", "rel-1.jpg"))).toBe(true);

    const before = fetches.length;
    const second = await art.getRelease("rel-1");
    expect(second?.body.equals(JPEG)).toBe(true);
    expect(fetches.length).toBe(before); // disk hit, no new network
  });

  it("resolves artist via Wikimedia commons file from MB+Wikidata", async () => {
    const fetchFn: typeof fetch = async (input) => {
      const url = String(input);
      fetches.push(url);
      if (url.includes("musicbrainz.org/ws/2/artist/")) {
        return jsonResponse({
          id: "art-1",
          name: "Test Act",
          relations: [{ type: "wikidata", url: { resource: "https://www.wikidata.org/wiki/Q1" } }],
        });
      }
      if (url.includes("wikidata.org")) {
        return jsonResponse({
          entities: {
            Q1: {
              claims: { P18: [{ mainsnak: { datavalue: { value: "Test_Act.jpg" } } }] },
              sitelinks: {},
            },
          },
        });
      }
      if (url.includes("commons.wikimedia.org")) return imageResponse();
      return new Response(null, { status: 404 });
    };
    const art = new ArtworkService({
      db,
      userAgent: "test",
      artDir: join(root, "art"),
      fetchFn,
    });
    const hit = await art.getArtist("art-1");
    expect(hit?.body[0]).toBe(0xff);
    expect(readFileSync(join(root, "art", "artist", "art-1.jpg"))[0]).toBe(0xff);
  });
});
