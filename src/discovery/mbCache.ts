import type { Db } from "../db/client.js";

type CacheRow = { payload: string; expires_at: number };

export const DAY_MS = 864e5;

/** JSON cache for MusicBrainz and its sister services, kept in the `mb_cache` table. */
export class MbCache {
  constructor(
    private readonly db: Db,
    private readonly now: () => number = Date.now,
  ) {}

  /** `allowStale` also returns expired rows, for when the upstream cannot be reached. */
  get<T = unknown>(key: string, opts: { allowStale?: boolean } = {}): T | null {
    const row = this.db
      .prepare("SELECT payload, expires_at FROM mb_cache WHERE cache_key = ?")
      .get(key) as CacheRow | undefined;
    if (!row || (!opts.allowStale && row.expires_at < this.now())) return null;
    try {
      return JSON.parse(row.payload) as T;
    } catch {
      return null;
    }
  }

  set(key: string, payload: unknown, ttlMs = DAY_MS) {
    this.db
      .prepare(
        `INSERT INTO mb_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`,
      )
      .run(key, JSON.stringify(payload), this.now() + ttlMs);
  }
}
