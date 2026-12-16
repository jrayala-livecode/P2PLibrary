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
});
