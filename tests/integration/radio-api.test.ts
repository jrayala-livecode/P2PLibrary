import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import { createTestApp } from "../helpers/testApp.js";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const artists = ["North", "South", "East", "West"];

describe("radio api", () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp(
      {
        artists: [
          {
            id: "art-north",
            name: "North",
            score: 100,
            tags: ["rock", "energetic"],
            suggested: [{ id: "art-new", name: "Newcomer" }],
          },
          {
            id: "art-new",
            name: "Newcomer",
            score: 80,
            tags: ["rock", "energetic"],
          },
        ],
        recordings: [
          {
            id: "fresh-1",
            title: "Fresh",
            artist: "Newcomer",
            artistMbid: "art-new",
            lengthSec: 100,
            score: 100,
          },
        ],
      },
      { tags: { "*": ["rock", "energetic"] }, listeners: { newcomer: 40, north: 9000 } },
    );
    artists.forEach((name, i) => {
      upsertTrack(t.db, {
        path: `/music/${name}.flac`,
        recording_mbid: `rec-${name}`,
        release_mbid: `rel-${name}`,
        title: `${name} Song`,
        artist: name,
        artist_mbid: `art-${name.toLowerCase()}`,
        album: name,
        duration_sec: 120,
        status: "ready",
      });
      void i;
    });
  });

  afterEach(async () => {
    await t.close();
  });

  it("builds owned songs and a download slot, then drops a missing song", async () => {
    await t.send("PUT", "/api/radio/mode", { mode: "basic" });
    const started = await (
      await t.send("POST", "/api/radio/start", {
        recordingMbid: "rec-North",
        artist: "North",
        title: "North Song",
      })
    ).json();
    expect(started.mode).toBe("basic");
    expect(started.items.length).toBeGreaterThan(1);
    const last = started.items.at(-1);
    expect(last.recordingMbid).toBe("fresh-1");
    expect(last.availability).not.toBe("owned");
    const ownedArtists = started.items.slice(0, -1).map((item: { artistName: string }) => item.artistName);
    for (let i = 1; i < ownedArtists.length; i++) {
      expect(ownedArtists[i]).not.toBe(ownedArtists[i - 1]);
    }

    const advanced = await (
      await t.send("POST", "/api/radio/advance", { recordingMbid: "fresh-1" })
    ).json();
    const again = advanced.items.findIndex(
      (item: { recordingMbid: string }) => item.recordingMbid === "fresh-1",
    );
    expect(again === -1 || again === advanced.items.length - 1).toBe(true);
  });

  it("conservative stays on owned songs", async () => {
    await t.send("PUT", "/api/radio/mode", { mode: "conservative" });
    const started = await (
      await t.send("POST", "/api/radio/start", {
        recordingMbid: "rec-North",
        artist: "North",
        title: "North Song",
      })
    ).json();
    expect(started.items.every((item: { availability: string }) => item.availability === "owned")).toBe(
      true,
    );
  });
});
