import type { Db } from "../db/client.js";
import { DAY_MS, MbCache } from "./mbCache.js";
import { MbNotFoundError, MbUnavailableError, isUnavailable } from "./mbErrors.js";
import { isRetryableStatus, parseRetryAfter, retryDelayMs } from "./retry.js";

const MB_HOST = "musicbrainz.org";
const MB_INTERVAL_MS = 1100;
const OTHER_INTERVAL_MS = 100;

export type MbTransportOptions = {
  /** Total tries per request, the first one included. */
  maxAttempts?: number;
  timeoutMs?: number;
  minIntervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

type Lane = { queue: Promise<void>; lastCall: number };

/** Rate-limited, retrying, cached JSON access to MusicBrainz and its sister services. */
export class MbTransport {
  private readonly cache: MbCache;
  private readonly lanes = new Map<string, Lane>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly maxAttempts: number;
  private readonly timeoutMs: number;
  private readonly mbIntervalMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;

  constructor(
    db: Db,
    readonly userAgent: string,
    private readonly fetchFn: typeof fetch = fetch,
    opts: MbTransportOptions = {},
  ) {
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.mbIntervalMs = opts.minIntervalMs ?? MB_INTERVAL_MS;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = opts.now ?? Date.now;
    this.cache = new MbCache(db, this.now);
  }

  /** One queue per host, so a slow MusicBrainz does not hold up Wikipedia and the reverse. */
  private throttle(host: string): Promise<void> {
    const lane = this.lanes.get(host) ?? { queue: Promise.resolve(), lastCall: 0 };
    this.lanes.set(host, lane);
    const interval = host === MB_HOST ? this.mbIntervalMs : OTHER_INTERVAL_MS;
    const turn = lane.queue.then(async () => {
      const wait = interval - (this.now() - lane.lastCall);
      if (wait > 0) await this.sleep(wait);
      lane.lastCall = this.now();
    });
    lane.queue = turn.catch(() => {});
    return turn;
  }

  cacheGet<T = unknown>(key: string): T | null {
    return this.cache.get<T>(key);
  }

  cacheSet(key: string, payload: unknown, ttlMs = DAY_MS) {
    this.cache.set(key, payload, ttlMs);
  }

  /**
   * MusicBrainz web service call, cached by `cacheKey`. When MusicBrainz cannot be reached,
   * an expired cache entry is better than an error, so that is served instead.
   */
  getJson(path: string, cacheKey: string, ttlMs = DAY_MS): Promise<any> {
    const fresh = this.cache.get(cacheKey);
    if (fresh) return Promise.resolve(fresh);
    const running = this.inFlight.get(cacheKey);
    if (running) return running;

    const request = this.fetchJson(`https://${MB_HOST}/ws/2/${path}`)
      .then((json) => {
        this.cache.set(cacheKey, json, ttlMs);
        return json;
      })
      .catch((err) => {
        const stale = isUnavailable(err) ? this.cache.get(cacheKey, { allowStale: true }) : null;
        if (stale) return stale;
        throw err;
      })
      .finally(() => this.inFlight.delete(cacheKey));
    this.inFlight.set(cacheKey, request);
    return request;
  }

  /**
   * Uncached GET with retries. Throws `MbNotFoundError` when the entity does not exist and
   * `MbUnavailableError` when the host stays busy, times out or cannot be reached.
   */
  async fetchJson(url: string): Promise<any> {
    const host = new URL(url).host;
    let last = new MbUnavailableError(`${host} unavailable`);
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      await this.throttle(host);
      let retryAfter: number | null = null;
      try {
        const res = await this.fetchFn(url, {
          headers: { "User-Agent": this.userAgent, Accept: "application/json" },
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (res.ok) return await res.json();
        if (!isRetryableStatus(res.status)) throw new MbNotFoundError(`${host} ${res.status}`);
        retryAfter = parseRetryAfter(res.headers.get("retry-after"), this.now());
        last = new MbUnavailableError(`${host} ${res.status}`, retryAfter ?? undefined);
      } catch (err) {
        if (err instanceof MbNotFoundError) throw err;
        // Network failure, timeout or a body that is not JSON.
        last = new MbUnavailableError(`${host}: ${err instanceof Error ? err.message : err}`);
      }
      const wait = retryDelayMs(attempt, retryAfter);
      if (wait == null || attempt === this.maxAttempts) break;
      await this.sleep(wait);
    }
    throw last;
  }
}
