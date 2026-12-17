import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, seedTracks } from "../helpers/testApp.js";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const lfData = {
  similarArtists: {
    "*": [
      { name: "Near Act", mbid: "near-1", match: 0.85, imageUrl: null },
      { name: "Mid Act", mbid: "mid-1", match: 0.4, imageUrl: null },
      { name: "Vague Act", mbid: "vague-1", match: 0.04, imageUrl: null },
    ],
  },
  similarTracks: {
    "band|one": [{ name: "Kin", artist: "Band", mbid: "kin-1", match: 0.6, durationSec: 120 }],
  },
  similarAlbums: {
    "band|album a": [
      { name: "Cousin Album", artist: "Band", mbid: "rg-cousin", match: 0.5, imageUrl: null },
    ],
  },
};

describe("explore and Last.fm", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp(
      {
        recordings: [
          {
            id: "one",
            title: "One",
            artist: "Band",
            artistMbid: "art-band",
            lengthSec: 100,
            score: 100,
          },
        ],
      },
      lfData,
    );
    seedTracks(t.db, 30);
  });

  afterEach(() => t.close());

  it("seeds Explore from the library and hides owned names", async () => {
    const seed = await t.get("/api/explore");
    expect(seed.available).toBe(true);
    expect(seed.youMightLike.map((a: any) => a.name)).toContain("Near Act");
    expect(seed.youMightLike.map((a: any) => a.name)).not.toContain("Artist 000");
    expect(seed.somethingDifferent?.name).toBe("Vague Act");
  });

  it("connects Last.fm and scrobbles once the half-track rule is met", async () => {
    expect(await t.get("/api/lastfm/status")).toMatchObject({
      enabled: true,
      canConnect: true,
      user: null,
    });
    const start = await (await t.send("POST", "/api/lastfm/connect")).json();
    expect(start.url).toContain("token=");
    await t.send("POST", "/api/lastfm/complete", { token: start.token });
    expect(await t.get("/api/lastfm/status")).toMatchObject({ user: "testuser" });

    const early = await (
      await t.send("POST", "/api/scrobble/progress", {
        recordingMbid: "one",
        artist: "Band",
        track: "One",
        durationSec: 100,
        positionSec: 10,
      })
    ).json();
    expect(early).toMatchObject({ nowPlaying: true, scrobbled: false });
    expect(t.lastfm.nowPlaying).toHaveLength(1);

    const done = await (
      await t.send("POST", "/api/scrobble/progress", {
        recordingMbid: "one",
        artist: "Band",
        track: "One",
        durationSec: 100,
        positionSec: 55,
      })
    ).json();
    expect(done.scrobbled).toBe(true);
    expect(t.lastfm.scrobbles).toHaveLength(1);

    await t.send("POST", "/api/scrobble/progress", {
      recordingMbid: "one",
      artist: "Band",
      track: "One",
      durationSec: 100,
      positionSec: 90,
    });
    expect(t.lastfm.scrobbles).toHaveLength(1);
  });

  it("returns related songs for a recording", async () => {
    const page = await t.get("/api/recordings/one");
    expect(page.track).toMatchObject({ title: "One", artistName: "Band" });
  });
});
