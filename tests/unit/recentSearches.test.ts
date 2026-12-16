import { describe, expect, it } from "vitest";
import { mergeSearch } from "../../src/ui/lib/recentSearches";

describe("mergeSearch", () => {
  it("puts the newest search first", () => {
    expect(mergeSearch(["blur"], "oasis")).toEqual(["oasis", "blur"]);
  });

  it("replaces the prefixes typed on the way to a query", () => {
    expect(mergeSearch(["ra", "blur"], "Radiohead")).toEqual(["Radiohead", "blur"]);
  });

  it("does not repeat a search, whatever its case", () => {
    expect(mergeSearch(["oasis", "blur"], "Blur")).toEqual(["Blur", "oasis"]);
  });

  it("ignores queries shorter than two characters", () => {
    expect(mergeSearch(["blur"], " a ")).toEqual(["blur"]);
  });

  it("keeps eight at most", () => {
    const list = Array.from({ length: 8 }, (_, i) => `term ${i}`);
    const merged = mergeSearch(list, "newest");
    expect(merged).toHaveLength(8);
    expect(merged[0]).toBe("newest");
    expect(merged).not.toContain("term 7");
  });
});
