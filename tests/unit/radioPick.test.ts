import { describe, expect, it } from "vitest";
import { dropUntilOwned, pickDownload, pickOwned, type PickTrack } from "../../src/radio/pick.js";

const song = (id: string, artist: string, tags: string[], listeners = 1000): PickTrack => ({
  recordingMbid: id,
  title: id,
  artistName: artist,
  artistMbid: artist,
  releaseMbid: null,
  albumTitle: null,
  durationSec: 120,
  tags,
  listeners,
  ownedCount: 2,
});

describe("radio pick", () => {
  const pool = [
    song("a1", "Alpha", ["rock", "energetic"]),
    song("a2", "Alpha", ["rock"]),
    song("b1", "Beta", ["rock", "energetic"]),
    song("c1", "Gamma", ["jazz"]),
    song("d1", "Delta", ["rock", "chill"], 20),
  ];

  it("keeps neighboring artists different and prefers matching tags", () => {
    const picked = pickOwned("basic", ["rock", "energetic"], pool, {
      count: 3,
      used: new Set(),
      lastArtist: null,
    });
    expect(picked).toHaveLength(3);
    expect(picked.every((t) => t.tags.includes("rock"))).toBe(true);
    for (let i = 1; i < picked.length; i++) {
      expect(picked[i]?.artistName).not.toBe(picked[i - 1]?.artistName);
    }
  });

  it("exploratory prefers the less-known matching artist", () => {
    const picked = pickOwned("exploratory", ["rock"], pool, {
      count: 1,
      used: new Set(),
      lastArtist: null,
    });
    expect(picked[0]?.artistName).toBe("Delta");
  });

  it("conservative skips a weak tag match", () => {
    const picked = pickOwned("conservative", ["rock", "energetic"], pool, {
      count: 4,
      used: new Set(),
      lastArtist: null,
    });
    expect(picked.map((t) => t.recordingMbid)).toEqual(["a1", "b1"]);
  });

  it("never downloads in conservative mode", () => {
    expect(
      pickDownload("conservative", ["rock"], [song("m", "Missing", ["rock"])], {
        used: new Set(),
        lastArtist: null,
      }),
    ).toBeNull();
    expect(
      pickDownload("basic", ["rock"], [song("m", "Missing", ["rock"])], {
        used: new Set(),
        lastArtist: "Alpha",
      })?.recordingMbid,
    ).toBe("m");
  });

  it("drops missing songs until an owned one", () => {
    expect(
      dropUntilOwned([
        { recordingMbid: "gone", owned: false },
        { recordingMbid: "stay", owned: true },
      ]),
    ).toEqual({ drop: ["gone"], next: "stay" });
  });
});
