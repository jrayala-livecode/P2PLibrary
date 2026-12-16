import type { Db } from "../db/client.js";

type CacheRow = { payload: string; expires_at: number };

const MIN_INTERVAL_MS = 1100;
const DAY_MS = 864e5;

/** Rate-limited, cached JSON access to MusicBrainz and its sister services. */
export class MbTransport {
  private queue: Promise<void> = Promise.resolve();
  private lastCall = 0;

  constructor(
    private readonly db: Db,
    readonly userAgent: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  /** Serialises callers so concurrent requests cannot share one slot. */
  private throttle(): Promise<void> {
    const turn = this.queue.then(async () => {
      const wait = MIN_INTERVAL_MS - (Date.now() - this.lastCall);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.lastCall = Date.now();
    });
    this.queue = turn.catch(() => {});
    return turn;
  }

  cacheGet<T = unknown>(key: string): T | null {
    const row = this.db
      .prepare("SELECT payload, expires_at FROM mb_cache WHERE cache_key = ?")
      .get(key) as CacheRow | undefined;
    if (!row || row.expires_at < Date.now()) return null;
    return JSON.parse(row.payload) as T;
  }

  cacheSet(key: string, payload: unknown, ttlMs = DAY_MS) {
    this.db
      .prepare(
        `INSERT INTO mb_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`,
      )
      .run(key, JSON.stringify(payload), Date.now() + ttlMs);
  }

  /** MusicBrainz web service call, cached by `cacheKey`. */
  async getJson(path: string, cacheKey: string, ttlMs = DAY_MS): Promise<any> {
    const cached = this.cacheGet(cacheKey);
    if (cached) return cached;
    const json = await this.fetchJson(`https://musicbrainz.org/ws/2/${path}`);
    if (json == null) throw new Error("MusicBrainz request failed");
    this.cacheSet(cacheKey, json, ttlMs);
    return json;
  }

  /** Uncached, rate-limited GET; null on a non-2xx answer. */
  async fetchJson(url: string): Promise<any | null> {
    await this.throttle();
    const res = await this.fetchFn(url, {
      headers: { "User-Agent": this.userAgent, Accept: "application/json" },
    });
    if (!res.ok) {
      if (url.includes("musicbrainz.org")) throw new Error(`MusicBrainz ${res.status}`);
      return null;
    }
    return res.json();
  }
}
