import { describe, expect, it } from "vitest";
import { rangeBounds, toggled, withAll, type Selection } from "../../src/ui/lib/selectionLogic.js";

const empty: Selection<string> = new Map();

describe("selection", () => {
  it("toggles an item in and out without touching the previous value", () => {
    const one = toggled(empty, "a", "A");
    expect([...one.keys()]).toEqual(["a"]);
    expect(empty.size).toBe(0);
    expect(toggled(one, "a", "A").size).toBe(0);
  });

  it("keeps the order items were picked in", () => {
    const sel = toggled(toggled(toggled(empty, "c", "C"), "a", "A"), "b", "B");
    expect([...sel.values()]).toEqual(["C", "A", "B"]);
  });

  it("adds a range without moving or replacing what is already selected", () => {
    const sel = withAll(toggled(empty, "b", "first"), [["a", "A"], ["b", "B"], ["c", "C"]]);
    expect([...sel.entries()]).toEqual([["b", "first"], ["a", "A"], ["c", "C"]]);
  });
});

describe("rangeBounds", () => {
  it("spans from the anchor in either direction", () => {
    expect(rangeBounds(2, 5)).toEqual([2, 5]);
    expect(rangeBounds(5, 2)).toEqual([2, 5]);
    expect(rangeBounds(3, 3)).toEqual([3, 3]);
  });

  it("is the single row when nothing was picked before", () => {
    expect(rangeBounds(null, 4)).toEqual([4, 4]);
  });
});
