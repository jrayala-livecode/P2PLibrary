import { describe, expect, it } from "vitest";
import {
  addToQueue,
  clearUpcoming,
  currentItem,
  cycleRepeat,
  emptyQueue,
  jumpTo,
  moveItem,
  nextIndex,
  playNext,
  prevIndex,
  removeAt,
  setQueue,
  toggleShuffle,
} from "../../src/ui/lib/queueLogic.js";

/** Deterministic stand-in for Math.random. */
const rng = () => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

const start = (items: string[], at = 0) => setQueue(emptyQueue<string>(), items, at);

describe("queue order", () => {
  it("steps forward and back and stops at both ends when repeat is off", () => {
    let q = start(["a", "b", "c"]);
    expect(prevIndex(q)).toBeNull();
    expect(nextIndex(q)).toBe(1);
    q = jumpTo(q, 2);
    expect(currentItem(q)).toBe("c");
    expect(nextIndex(q)).toBeNull();
    expect(nextIndex(q, true)).toBeNull();
    expect(prevIndex(q)).toBe(1);
  });

  it("wraps with repeat all and replays with repeat one only on auto-advance", () => {
    let q = cycleRepeat(jumpTo(start(["a", "b"]), 1));
    expect(q.repeat).toBe("all");
    expect(nextIndex(q, true)).toBe(0);
    expect(prevIndex(jumpTo(q, 0))).toBe(1);

    q = cycleRepeat(q);
    expect(q.repeat).toBe("one");
    expect(nextIndex(q, true)).toBe(1);
    expect(nextIndex(jumpTo(q, 0), false)).toBe(1);
    expect(cycleRepeat(q).repeat).toBe("off");
  });

  it("inserts play-next after the current item and appends add-to-queue", () => {
    let q = start(["a", "b", "c"], 1);
    q = playNext(q, "x");
    q = addToQueue(q, ["y", "z"]);
    expect(q.items).toEqual(["a", "b", "x", "c", "y", "z"]);
    expect(currentItem(q)).toBe("b");
  });

  it("keeps the current item when another one is removed or moved", () => {
    let q = start(["a", "b", "c", "d"], 2);
    q = removeAt(q, 0);
    expect(currentItem(q)).toBe("c");
    expect(q.index).toBe(1);
    q = moveItem(q, 1, 0);
    expect(q.items).toEqual(["c", "b", "d"]);
    expect(currentItem(q)).toBe("c");
    q = moveItem(q, 2, 0);
    expect(q.items).toEqual(["d", "c", "b"]);
    expect(q.index).toBe(1);
  });

  it("moves to the following item when the current one is removed", () => {
    let q = start(["a", "b", "c"], 1);
    q = removeAt(q, 1);
    expect(currentItem(q)).toBe("c");
    q = removeAt(q, 1);
    expect(currentItem(q)).toBe("a");
    q = removeAt(q, 0);
    expect(q.index).toBe(-1);
    expect(currentItem(q)).toBeNull();
  });

  it("clears only what is still to come", () => {
    const q = clearUpcoming(start(["a", "b", "c", "d"], 1));
    expect(q.items).toEqual(["a", "b"]);
    expect(currentItem(q)).toBe("b");
  });
});

describe("shuffle", () => {
  const letters = "abcdefghij".split("");

  it("shuffles only the upcoming items and restores the order when turned off", () => {
    const q = start(letters, 3);
    const on = toggleShuffle(q, rng());
    expect(on.shuffle).toBe(true);
    expect(on.items.slice(0, 4)).toEqual(["a", "b", "c", "d"]);
    expect(currentItem(on)).toBe("d");
    expect([...on.items].sort()).toEqual(letters);
    expect(on.items.slice(4)).not.toEqual(letters.slice(4));

    const off = toggleShuffle(jumpTo(on, 6));
    expect(off.items).toEqual(letters);
    expect(currentItem(off)).toBe(on.items[6]);
  });

  it("starts a shuffled queue with the chosen item and keeps every track", () => {
    const q = setQueue(emptyQueue<string>(), letters, 5, { shuffle: true, rng: rng() });
    expect(q.index).toBe(0);
    expect(currentItem(q)).toBe("f");
    expect([...q.items].sort()).toEqual(letters);
    expect(toggleShuffle(q).items).toEqual(letters);
  });

  it("keeps items added while shuffled after shuffle is turned off", () => {
    let q = toggleShuffle(start(["a", "b", "c"]), rng());
    q = playNext(q, "x");
    const off = toggleShuffle(q);
    expect([...off.items].sort()).toEqual(["a", "b", "c", "x"]);
    expect(currentItem(off)).toBe("a");
  });
});
