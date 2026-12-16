import { describe, expect, it } from "vitest";
import { durationsMatch } from "../../src/validate/probe.js";

describe("durationsMatch", () => {
  it("allows a few seconds between a rip and the MusicBrainz length", () => {
    expect(durationsMatch(183, 183)).toBe(true);
    expect(durationsMatch(183.4, 183)).toBe(true);
    expect(durationsMatch(65, 64)).toBe(true);
    expect(durationsMatch(180, 183)).toBe(true);
    expect(durationsMatch(187, 183)).toBe(false);
    expect(durationsMatch(null, 183)).toBe(false);
  });
});
