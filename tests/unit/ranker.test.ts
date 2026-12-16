import { describe, expect, it } from "vitest";
import { rankCandidates } from "../../src/download/ranker.js";

describe("rankCandidates", () => {
  it("prefers flac over mp3 and filters low bitrate", () => {
    const ranked = rankCandidates(
      [
        {
          username: "a",
          filename: "song.mp3",
          size: 1,
          bitrate: 128,
          speed: 100,
        },
        {
          username: "b",
          filename: "song.flac",
          size: 2,
          speed: 10,
        },
        {
          username: "c",
          filename: "song.mp3",
          size: 1,
          bitrate: 320,
          speed: 50,
        },
      ],
      { formats: ["flac", "mp3_320", "mp3_256", "mp3_192"], minBitrate: 192 },
    );
    expect(ranked[0].filename).toBe("song.flac");
    expect(ranked.some((c) => c.bitrate === 128)).toBe(false);
  });

  it("filters duration mismatch when expected set", () => {
    const ranked = rankCandidates(
      [
        { username: "a", filename: "a.flac", size: 1, length: 200 },
        { username: "b", filename: "b.flac", size: 1, length: 180 },
      ],
      { formats: ["flac"], minBitrate: 192, expectedDurationSec: 180 },
    );
    expect(ranked).toHaveLength(1);
    expect(ranked[0].filename).toBe("b.flac");
  });

  it("accepts rips a few seconds off the expected duration", () => {
    const ranked = rankCandidates(
      [
        { username: "a", filename: "a.flac", size: 1, length: 64 },
        { username: "b", filename: "b.flac", size: 1, length: 68 },
        { username: "c", filename: "c.flac", size: 1, length: 69 },
      ],
      { formats: ["flac"], minBitrate: 192, expectedDurationSec: 65 },
    );
    expect(ranked.map((c) => c.username)).toEqual(["a", "b"]);
  });

  it("puts peers with a free upload slot first within a format", () => {
    const ranked = rankCandidates(
      [
        { username: "busy", filename: "a.flac", size: 1, speed: 900, freeSlot: false },
        { username: "free", filename: "b.flac", size: 1, speed: 10, freeSlot: true },
        { username: "mp3", filename: "c.mp3", size: 1, bitrate: 320, speed: 999, freeSlot: true },
      ],
      { formats: ["flac", "mp3_320"], minBitrate: 192 },
    );
    expect(ranked.map((c) => c.username)).toEqual(["free", "busy", "mp3"]);
  });
});
