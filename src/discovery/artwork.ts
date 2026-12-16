import type { Db } from "../db/client.js";
import { DAY_MS, MbCache } from "./mbCache.js";

type Cover = { url: string | null };

export class ArtworkService {
  private readonly cache: MbCache;

  constructor(
    db: Db,
    private readonly userAgent: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.cache = new MbCache(db);
  }

  private async frontCover(kind: "release" | "release-group", mbid: string, size: 250 | 500) {
    const key = `caa:${kind}:${mbid}:${size}`;
    const cached = this.cache.get<Cover>(key);
    if (cached) return cached.url;
    const url = `https://coverartarchive.org/${kind}/${mbid}/front-${size}`;
    try {
      const res = await this.fetchFn(url, {
        method: "HEAD",
        headers: { "User-Agent": this.userAgent },
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
      });
      const finalUrl = res.ok ? res.url || url : null;
      // Only a definite answer is remembered; a busy archive is asked again next time.
      if (res.ok || res.status === 404) {
        this.cache.set(key, { url: finalUrl }, finalUrl ? 7 * DAY_MS : DAY_MS);
      }
      return finalUrl;
    } catch {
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
