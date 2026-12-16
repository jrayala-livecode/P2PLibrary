import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "../../src/db/client";
import { MbNotFoundError, MbUnavailableError } from "../../src/discovery/mbErrors";
import { MbTransport } from "../../src/discovery/mbTransport";

type Answer = { status: number; body?: unknown; retryAfter?: string } | Error;

/** A `fetch` that plays back `answers` in order and repeats the last one. */
function scriptedFetch(answers: Answer[]) {
  const calls: string[] = [];
  const fetchFn = (async (url: string) => {
    calls.push(String(url));
    const answer = answers[Math.min(calls.length - 1, answers.length - 1)];
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer.body ?? {}), {
      status: answer.status,
      headers: answer.retryAfter ? { "retry-after": answer.retryAfter } : {},
    });
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}

const BUSY: Answer = { status: 503, retryAfter: "1" };

describe("MbTransport", () => {
  let db: Db;
  let clock: number;
  let waits: number[];

  const transport = (answers: Answer[]) => {
    const { fetchFn, calls } = scriptedFetch(answers);
    const t = new MbTransport(db, "test/1.0", fetchFn, {
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    return { t, calls };
  };

  beforeEach(() => {
    db = openDb(":memory:");
    clock = 1_000_000;
    waits = [];
  });
  afterEach(() => db.close());

  it("retries a busy answer and returns the eventual result", async () => {
    const { t, calls } = transport([BUSY, BUSY, { status: 200, body: { id: "a" } }]);
    expect(await t.getJson("artist/a?fmt=json", "artist:a")).toEqual({ id: "a" });
    expect(calls).toHaveLength(3);
    // Two retry waits of at least the second the server asked for.
    expect(waits.filter((ms) => ms >= 1000)).toHaveLength(2);
  });

  it("retries network failures the same way", async () => {
    const { t, calls } = transport([new TypeError("fetch failed"), { status: 200, body: { ok: 1 } }]);
    expect(await t.getJson("x", "k")).toEqual({ ok: 1 });
    expect(calls).toHaveLength(2);
  });

  it("serves the expired cache entry when MusicBrainz stays busy", async () => {
    const first = transport([{ status: 200, body: { v: "old" } }]);
    await first.t.getJson("x", "k", 1000);
    clock += 5000;

    const { t, calls } = transport([BUSY]);
    expect(await t.getJson("x", "k", 1000)).toEqual({ v: "old" });
    expect(calls).toHaveLength(5);
  });

  it("throws MbUnavailableError when busy with nothing cached", async () => {
    const { t, calls } = transport([BUSY]);
    const err = await t.getJson("x", "k").catch((e) => e);
    expect(err).toBeInstanceOf(MbUnavailableError);
    expect(err.retryAfterSec).toBe(1);
    expect(calls).toHaveLength(5);
  });

  it("gives up at once when asked to wait a long time", async () => {
    const { t, calls } = transport([{ status: 503, retryAfter: "120" }]);
    await expect(t.getJson("x", "k")).rejects.toBeInstanceOf(MbUnavailableError);
    expect(calls).toHaveLength(1);
  });

  it("throws MbNotFoundError on 404 without retrying or using stale data", async () => {
    const first = transport([{ status: 200, body: { v: "old" } }]);
    await first.t.getJson("x", "k", 1000);
    clock += 5000;

    const { t, calls } = transport([{ status: 404 }]);
    await expect(t.getJson("x", "k", 1000)).rejects.toBeInstanceOf(MbNotFoundError);
    expect(calls).toHaveLength(1);
  });

  it("answers from the fresh cache without a request", async () => {
    const { t, calls } = transport([{ status: 200, body: { v: 1 } }]);
    await t.getJson("x", "k");
    await t.getJson("x", "k");
    expect(calls).toHaveLength(1);
  });

  it("shares one upstream call between identical concurrent requests", async () => {
    const { t, calls } = transport([{ status: 200, body: { v: 1 } }]);
    const [a, b, c] = await Promise.all([t.getJson("x", "k"), t.getJson("x", "k"), t.getJson("x", "k")]);
    expect([a, b, c]).toEqual([{ v: 1 }, { v: 1 }, { v: 1 }]);
    expect(calls).toHaveLength(1);
  });

  it("spaces MusicBrainz calls but does not make other hosts wait for them", async () => {
    const { t } = transport([{ status: 200, body: {} }]);
    await t.getJson("a", "ka");
    await t.getJson("b", "kb");
    expect(waits).toEqual([1100]);

    waits.length = 0;
    await t.fetchJson("https://www.wikidata.org/wiki/Special:EntityData/Q1.json");
    expect(waits).toEqual([]);
  });
});
