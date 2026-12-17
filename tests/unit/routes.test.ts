import { describe, expect, it } from "vitest";
import {
  canGoBack,
  canGoForward,
  nextMax,
  pushedEntry,
  readEntry,
} from "../../src/ui/lib/historyState.js";
import { formatRoute, parseHref, parseRoute, sectionOf, type Route } from "../../src/ui/lib/routes.js";

const ROUTES: Array<[string, Route]> = [
  ["/", { name: "home" }],
  ["/explore", { name: "explore", q: "" }],
  ["/explore?q=daft+punk", { name: "explore", q: "daft punk" }],
  ["/search/albums?q=a%26b", { name: "search", kind: "albums", q: "a&b" }],
  ["/library", { name: "library", tab: "playlists", sort: "added", q: "" }],
  ["/library?tab=songs&sort=artist&q=x", { name: "library", tab: "songs", sort: "artist", q: "x" }],
  ["/library/album/local%3AWyJhIiwiYiJd", { name: "album", id: "local:WyJhIiwiYiJd", source: "library" }],
  ["/artist/abc", { name: "artist", id: "abc" }],
  ["/album/abc", { name: "album", id: "abc", source: "release" }],
  ["/album/rg/abc", { name: "album", id: "abc", source: "release-group" }],
  ["/song/rec1", { name: "song", id: "rec1" }],
  ["/playlist/p1", { name: "playlist", id: "p1" }],
  ["/downloads", { name: "downloads" }],
  ["/review", { name: "review" }],
  ["/settings", { name: "settings" }],
];

describe("routes", () => {
  it.each(ROUTES)("round-trips %s", (href, route) => {
    expect(parseHref(href)).toEqual(route);
    expect(formatRoute(route)).toBe(href);
  });

  it("falls back to home and to default query values", () => {
    expect(parseRoute("/nope")).toEqual({ name: "home" });
    expect(parseRoute("/artist")).toEqual({ name: "home" });
    expect(parseRoute("/library", "?tab=bogus")).toMatchObject({ tab: "playlists" });
    expect(parseRoute("/search/bogus", "?q=a")).toMatchObject({ kind: "songs", q: "a" });
  });

  it("maps every route to a rail section", () => {
    expect(sectionOf({ name: "playlist", id: "x" })).toBe("library");
    expect(sectionOf({ name: "album", id: "x", source: "library" })).toBe("library");
    expect(sectionOf({ name: "album", id: "x", source: "release" })).toBe("explore");
    expect(sectionOf({ name: "artist", id: "x" })).toBe("explore");
    expect(sectionOf({ name: "settings" })).toBe("settings");
  });
});

describe("history entries", () => {
  it("reads only well-formed state", () => {
    expect(readEntry(null)).toBeNull();
    expect(readEntry({ name: "home" })).toBeNull();
    expect(readEntry({ key: "k", idx: 2, extra: 1 })).toEqual({ key: "k", idx: 2 });
  });

  it("tracks back and forward availability across push and pop", () => {
    const first = { key: "a", idx: 0 };
    expect(canGoBack(first)).toBe(false);

    const second = pushedEntry(first, "b");
    const third = pushedEntry(second, "c");
    let max = nextMax("push", third, 0);
    expect(third).toEqual({ key: "c", idx: 2 });
    expect(canGoForward(third, max)).toBe(false);

    max = nextMax("pop", second, max);
    expect(canGoBack(second)).toBe(true);
    expect(canGoForward(second, max)).toBe(true);

    // A push from the middle of the stack drops everything after it.
    const branch = pushedEntry(second, "d");
    max = nextMax("push", branch, max);
    expect(max).toBe(2);
    expect(canGoForward(branch, max)).toBe(false);
  });
});
