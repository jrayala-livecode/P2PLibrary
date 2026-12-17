import { describe, expect, it } from "vitest";
import { lastFmSig } from "../../src/discovery/lastfmSig.js";
import { pickExploreSeed } from "../../src/catalog/exploreSeed.js";
import { shouldScrobble } from "../../src/scrobble/gate.js";

describe("lastFmSig", () => {
  it("matches the Last.fm signed-parameter recipe", () => {
    // Documented shape: sorted keys, concatenated, secret, md5.
    expect(lastFmSig({ method: "auth.getToken", api_key: "xxx" }, "yyy")).toBe(
      lastFmSig({ api_key: "xxx", method: "auth.getToken" }, "yyy"),
    );
    expect(lastFmSig({ method: "auth.getToken", api_key: "xxx", format: "json" }, "yyy")).toBe(
      lastFmSig({ method: "auth.getToken", api_key: "xxx" }, "yyy"),
    );
    expect(lastFmSig({ api_key: "x", method: "a" }, "s")).toMatch(/^[a-f0-9]{32}$/);
  });
});

describe("pickExploreSeed", () => {
  const a = (name: string, match: number) => ({
    name,
    mbid: null,
    match,
    imageUrl: null,
  });

  it("fills You might like from strong matches and hides owned artists", () => {
    const seed = pickExploreSeed(
      [[a("Owned Band", 0.9), a("Near One", 0.8), a("Near Two", 0.7), a("Far Away", 0.05)]],
      new Set(["owned band"]),
      { likeLimit: 2, rng: () => 0 },
    );
    expect(seed.youMightLike.map((x) => x.name)).toEqual(["Near One", "Near Two"]);
    expect(seed.somethingDifferent?.name).toBe("Far Away");
  });

  it("returns empty shelves when everything is already owned", () => {
    expect(pickExploreSeed([[a("Mine", 0.9)]], new Set(["mine"]))).toEqual({
      youMightLike: [],
      somethingDifferent: null,
    });
  });
});

describe("shouldScrobble", () => {
  it("fires at half the track or after four minutes", () => {
    expect(shouldScrobble(0, 200)).toBe(false);
    expect(shouldScrobble(99, 200)).toBe(false);
    expect(shouldScrobble(100, 200)).toBe(true);
    expect(shouldScrobble(240, 600)).toBe(true);
    expect(shouldScrobble(239, 600)).toBe(false);
    expect(shouldScrobble(30, null)).toBe(false);
  });
});
