import { describe, expect, it } from "vitest";
import { durationsMatch } from "../../src/validate/probe.js";

describe("durationsMatch", () => {
  it("requires whole-second equality with MusicBrainz", () => {
    expect(durationsMatch(183, 183)).toBe(true);
    expect(durationsMatch(183.4, 183)).toBe(true);
    expect(durationsMatch(184, 183)).toBe(false);
    expect(durationsMatch(null, 183)).toBe(false);
  });
});
