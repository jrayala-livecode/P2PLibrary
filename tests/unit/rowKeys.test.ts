import { describe, expect, it } from "vitest";
import { rowKeyTarget } from "../../src/ui/lib/rowKeys";

describe("rowKeyTarget", () => {
  it("moves one row with the arrows and ten with the page keys", () => {
    expect(rowKeyTarget("ArrowDown", 5, 100)).toBe(6);
    expect(rowKeyTarget("ArrowUp", 5, 100)).toBe(4);
    expect(rowKeyTarget("PageDown", 5, 100)).toBe(15);
    expect(rowKeyTarget("PageUp", 15, 100)).toBe(5);
  });

  it("jumps to the ends with Home and End", () => {
    expect(rowKeyTarget("Home", 50, 100)).toBe(0);
    expect(rowKeyTarget("End", 50, 100)).toBe(99);
  });

  it("stops at the first and last row", () => {
    expect(rowKeyTarget("ArrowUp", 0, 100)).toBe(0);
    expect(rowKeyTarget("PageDown", 95, 100)).toBe(99);
  });

  it("leaves other keys and empty lists alone", () => {
    expect(rowKeyTarget("a", 5, 100)).toBeNull();
    expect(rowKeyTarget("ArrowDown", 0, 0)).toBeNull();
  });
});
