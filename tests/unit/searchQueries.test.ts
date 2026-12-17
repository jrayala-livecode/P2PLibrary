import { describe, expect, it } from "vitest";
import { buildSearchQueries, queryForAttempt, stripDecorations } from "../../src/download/searchQueries.js";
import { isSearchDue, nextSearchAtSql, searchBackoffMs } from "../../src/download/searchBackoff.js";

describe("stripDecorations", () => {
  it("drops remaster and feat clutter", () => {
    expect(stripDecorations("Song (Remastered 2020)")).toBe("Song");
    expect(stripDecorations("Song feat. Someone")).toBe("Song");
    expect(stripDecorations("Song - Live")).toBe("Song");
  });
});

describe("buildSearchQueries", () => {
  it("orders specific queries before loose ones and de-dupes", () => {
    const q = buildSearchQueries({
      artist: "Machine Drum",
      album: "Urban Biology",
      title: "Berim (Original Mix)",
    });
    expect(q[0]).toBe("Machine Drum Urban Biology Berim (Original Mix)");
    expect(q).toContain("Machine Drum Berim (Original Mix)");
    expect(q).toContain("Machine Drum Berim");
    expect(q).toContain("Berim");
    expect(new Set(q.map((s) => s.toLowerCase())).size).toBe(q.length);
  });

  it("cycles with queryForAttempt", () => {
    const fields = { artist: "A", album: "B", title: "C" };
    const all = buildSearchQueries(fields);
    expect(queryForAttempt(fields, 0)).toBe(all[0]);
    expect(queryForAttempt(fields, all.length)).toBe(all[0]);
    expect(queryForAttempt(fields, 1)).toBe(all[1]);
  });
});

describe("searchBackoff", () => {
  it("grows then caps", () => {
    expect(searchBackoffMs(0)).toBe(30_000);
    expect(searchBackoffMs(1)).toBe(60_000);
    expect(searchBackoffMs(99)).toBe(30 * 60_000);
  });

  it("formats next_search_at and checks due", () => {
    const sql = nextSearchAtSql(Date.UTC(2026, 0, 1, 12, 0, 0), 60_000);
    expect(sql).toBe("2026-01-01 12:01:00");
    expect(isSearchDue(null)).toBe(true);
    expect(isSearchDue(sql, Date.UTC(2026, 0, 1, 12, 0, 30))).toBe(false);
    expect(isSearchDue(sql, Date.UTC(2026, 0, 1, 12, 1, 0))).toBe(true);
  });
});
