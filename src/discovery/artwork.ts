import type { Db } from "../db/client.js";

type CacheRow = { payload: string; expires_at: number };

export class ArtworkService {
  constructor(
    private readonly db: Db,
    private readonly userAgent: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  private readCache(key: string): { hit: boolean; url: string | null } {
    const row = this.db.prepare("SELECT payload, expires_at FROM mb_cache WHERE cache_key = ?").get(key) as
      | CacheRow
      | undefined;
    if (!row || row.expires_at < Date.now()) return { hit: false, url: null };
    try {
      return { hit: true, url: (JSON.parse(row.payload) as { url: string | null }).url };
    } catch {
      return { hit: false, url: null };
    }
  }

  private writeCache(key: string, url: string | null, ttlMs: number) {
    this.db
      .prepare(
        `INSERT INTO mb_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`,
      )
      .run(key, JSON.stringify({ url }), Date.now() + ttlMs);
  }

  private async frontCover(kind: "release" | "release-group", mbid: string, size: 250 | 500) {
    const key = `caa:${kind}:${mbid}:${size}`;
    const cached = this.readCache(key);
    if (cached.hit) return cached.url;
    const url = `https://coverartarchive.org/${kind}/${mbid}/front-${size}`;
    try {
      const res = await this.fetchFn(url, {
        method: "HEAD",
        headers: { "User-Agent": this.userAgent },
        redirect: "follow",
      });
      const finalUrl = res.ok ? res.url || url : null;
      this.writeCache(key, finalUrl, finalUrl ? 7 * 864e5 : 3600e3);
      return finalUrl;
    } catch {
      this.writeCache(key, null, 3600e3);
      return null;
    }
  }

  coverForRelease(mbid: string, size: 250 | 500 = 250) {
    return this.frontCover("release", mbid, size);
  }

  coverForReleaseGroup(mbid: string, size: 250 | 500 = 250) {
    return this.frontCover("release-group", mbid, size);
  }
}
