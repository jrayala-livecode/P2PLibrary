import { describe, expect, it } from "vitest";
import { PageLoader, type Page } from "../../src/ui/lib/pageLoader.js";

type Call = { offset: number; limit: number; resolve: (p: Page<number>) => void; reject: (e: Error) => void };

/** Loader over a list of `total` numbers whose requests are answered by hand. */
function harness(total: number, opts = {}) {
  const calls: Call[] = [];
  let changes = 0;
  const loader = new PageLoader<number>(
    (offset, limit) =>
      new Promise((resolve, reject) => calls.push({ offset, limit, resolve, reject })),
    () => (changes += 1),
    opts,
  );
  const answer = async (call: Call) => {
    const items = Array.from(
      { length: Math.max(0, Math.min(call.limit, total - call.offset)) },
      (_, i) => call.offset + i,
    );
    call.resolve({ total, offset: call.offset, items });
    await new Promise((r) => setTimeout(r, 0));
  };
  return { loader, calls, answer, changes: () => changes };
}

describe("PageLoader", () => {
  it("maps indexes to pages and reports the total after the first page", async () => {
    const h = harness(250);
    h.loader.ensureRange(0, 0);
    expect(h.calls).toHaveLength(1);
    expect(h.calls[0]).toMatchObject({ offset: 0, limit: 100 });
    expect(h.loader.total).toBeNull();

    await h.answer(h.calls[0]);
    expect(h.loader.total).toBe(250);
    expect(h.loader.get(0)).toBe(0);
    expect(h.loader.get(99)).toBe(99);
    expect(h.loader.get(100)).toBeUndefined();
    expect(h.changes()).toBe(1);
  });

  it("requests each page once and only the pages a range touches", async () => {
    const h = harness(1000);
    h.loader.ensureRange(0, 0);
    await h.answer(h.calls[0]);
    h.loader.ensureRange(195, 205);
    h.loader.ensureRange(199, 201);
    expect(h.calls.map((c) => c.offset)).toEqual([0, 100, 200]);
    h.loader.ensureRange(0, 50);
    expect(h.calls).toHaveLength(3);
  });

  it("never asks past the known total", async () => {
    const h = harness(150);
    h.loader.ensureRange(0, 0);
    await h.answer(h.calls[0]);
    h.loader.ensureRange(140, 900);
    expect(h.calls.map((c) => c.offset)).toEqual([0, 100]);
    h.loader.ensureRange(400, 500);
    expect(h.calls).toHaveLength(2);
  });

  it("keeps at most three requests in flight and serves the newest waiting page first", async () => {
    const h = harness(5000);
    h.loader.ensureRange(0, 0);
    await h.answer(h.calls[0]);
    for (const page of [1, 2, 3, 4, 5, 6, 7, 8, 9]) h.loader.ensureRange(page * 100, page * 100);
    expect(h.loader.inFlightCount).toBe(3);
    expect(h.calls.slice(1).map((c) => c.offset)).toEqual([100, 200, 300]);

    await h.answer(h.calls[1]);
    // Page 9 was asked for last, so it goes first; pages 4 and 5 fell out of the waiting list.
    expect(h.calls[4].offset).toBe(900);
    await h.answer(h.calls[2]);
    await h.answer(h.calls[3]);
    await h.answer(h.calls[4]);
    expect(h.calls.map((c) => c.offset).sort((a, b) => a - b)).toEqual([
      0, 100, 200, 300, 600, 700, 800, 900,
    ]);
  });

  it("returns a contiguous window that stops at the first unloaded row", async () => {
    const h = harness(300);
    h.loader.ensureRange(0, 0);
    await h.answer(h.calls[0]);
    expect(h.loader.window(95, 20)).toEqual([95, 96, 97, 98, 99]);
    expect(h.loader.window(100, 20)).toEqual([]);
  });

  it("caps the total and waits before retrying a failed page", async () => {
    let now = 0;
    const h = harness(90_000, { maxTotal: 500, now: () => now, retryAfterMs: 5000 });
    h.loader.ensureRange(0, 0);
    await h.answer(h.calls[0]);
    expect(h.loader.total).toBe(500);

    h.loader.ensureRange(100, 100);
    h.calls[1].reject(new Error("boom"));
    await new Promise((r) => setTimeout(r, 0));
    expect(h.loader.error).toBe("boom");
    h.loader.ensureRange(100, 100);
    expect(h.calls).toHaveLength(2);
    now = 6000;
    h.loader.ensureRange(100, 100);
    expect(h.calls).toHaveLength(3);
  });
});
