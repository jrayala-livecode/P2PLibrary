import { resolve } from "node:path";
import type { Db } from "../db/client.js";
import { ArtDisk, type ArtFile, type ArtKind } from "./artDisk.js";
import { fetchImageBytes } from "./artFetch.js";
import type { LastFmClient } from "./lastfm.js";
import { DAY_MS, MbCache } from "./mbCache.js";
import {
  fromCommonsFile,
  fromCoverArtArchive,
  fromItunes,
  fromWikipediaSummary,
  mbArtistHint,
  type SourceHit,
} from "./artSources.js";

export type { ArtFile };

type Neg = { miss: true };
type Meta = { source: string };

export type ArtworkDeps = {
  db: Db;
  userAgent: string;
  artDir: string;
  lastfm?: LastFmClient | null;
  fetchFn?: typeof fetch;
  /** Optional release/album title hints for iTunes / Last.fm album lookup. */
  albumHint?: (mbid: string, kind: "release" | "release-group") => Promise<{
    artist?: string | null;
    title?: string | null;
  } | null>;
};

/**
 * Resolves cover/artist art from several free sources and keeps bytes under DATA_DIR/art.
 * `/api/art/*` serves these files so the browser does not re-hit CAA/Wikimedia every time.
 */
export class ArtworkService {
  private readonly cache: MbCache;
  private readonly disk: ArtDisk;
  private readonly ua: string;
  private readonly fetchFn: typeof fetch;
  private readonly lastfm: LastFmClient | null;
  private readonly albumHint: ArtworkDeps["albumHint"];
  private readonly inflight = new Map<string, Promise<ArtFile | null>>();

  constructor(deps: ArtworkDeps) {
    this.cache = new MbCache(deps.db);
    this.disk = new ArtDisk(deps.artDir);
    this.ua = deps.userAgent;
    this.fetchFn = deps.fetchFn ?? fetch;
    this.lastfm = deps.lastfm ?? null;
    this.albumHint = deps.albumHint;
  }

  /** @deprecated Prefer getRelease — kept for older fakes/tests that return URLs. */
  async coverForRelease(mbid: string): Promise<string | null> {
    const hit = await this.getRelease(mbid);
    return hit ? `/api/art/release/${mbid}` : null;
  }

  async coverForReleaseGroup(mbid: string): Promise<string | null> {
    const hit = await this.getReleaseGroup(mbid);
    return hit ? `/api/art/release-group/${mbid}` : null;
  }

  getRelease(mbid: string) {
    return this.resolve("release", mbid, () => this.lookupRelease("release", mbid));
  }

  getReleaseGroup(mbid: string) {
    return this.resolve("release-group", mbid, () => this.lookupRelease("release-group", mbid));
  }

  getArtist(mbid: string, hint?: { name?: string | null }) {
    return this.resolve("artist", mbid, () => this.lookupArtist(mbid, hint?.name ?? null));
  }

  private metaKey(kind: ArtKind, id: string) {
    return `art-meta:${kind}:${id}`;
  }

  private async resolve(
    kind: ArtKind,
    id: string,
    lookup: () => Promise<SourceHit | null>,
  ): Promise<ArtFile | null> {
    const disk = this.disk.read(kind, id);
    if (disk) return disk;

    const neg = this.cache.get<Neg>(this.metaKey(kind, id));
    if (neg?.miss) return null;

    const key = `${kind}:${id}`;
    const pending = this.inflight.get(key);
    if (pending) return pending;

    const work = (async () => {
      try {
        const hit = await lookup();
        if (!hit) {
          this.cache.set(this.metaKey(kind, id), { miss: true } satisfies Neg, DAY_MS);
          return null;
        }
        const stored = this.disk.write(kind, id, hit.body, hit.contentType);
        this.cache.set(this.metaKey(kind, id), { source: hit.source } satisfies Meta, 30 * DAY_MS);
        // Keep legacy MB artist-image URL cache warm for pages that still read it.
        if (kind === "artist") {
          this.cache.set(`artist-image:${id}`, { url: `/api/art/artist/${id}` }, 7 * DAY_MS);
        }
        return stored;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, work);
    return work;
  }

  private async lookupRelease(
    kind: "release" | "release-group",
    mbid: string,
  ): Promise<SourceHit | null> {
    const caa = await fromCoverArtArchive(kind, mbid, this.ua, this.fetchFn);
    if (caa) return caa;

    if (this.lastfm?.enabled) {
      const url = await this.lastfm.albumImage({ mbid }).catch(() => null);
      const img = url ? await fetchImageBytes(url, this.ua, this.fetchFn) : null;
      if (img) return { ...img, source: "lastfm" };
    }

    const hint = (await this.albumHint?.(mbid, kind).catch(() => null)) ?? null;
    if (hint?.artist && hint?.title) {
      if (this.lastfm?.enabled) {
        const url = await this.lastfm
          .albumImage({ artist: hint.artist, album: hint.title })
          .catch(() => null);
        const img = url ? await fetchImageBytes(url, this.ua, this.fetchFn) : null;
        if (img) return { ...img, source: "lastfm" };
      }
      const itunes = await fromItunes(
        `${hint.artist} ${hint.title}`,
        "album",
        this.ua,
        this.fetchFn,
      );
      if (itunes) return itunes;
    }
    return null;
  }

  private async lookupArtist(mbid: string, nameHint: string | null): Promise<SourceHit | null> {
    const named = this.cache.get<{ image?: string }>(`artist-image-name:${mbid}`);
    if (named?.image) {
      const hit = await fromCommonsFile(named.image, this.ua, this.fetchFn);
      if (hit) return hit;
    }
    const cachedUrl = this.cache.get<{ url?: string | null }>(`artist-image:${mbid}`)?.url;
    if (cachedUrl && !cachedUrl.startsWith("/")) {
      const img = await fetchImageBytes(cachedUrl, this.ua, this.fetchFn);
      if (img) return { ...img, source: "mb-cache" };
    }

    const hint = await mbArtistHint(mbid, this.ua, this.fetchFn);
    if (hint.commonsFile) {
      this.cache.set(`artist-image-name:${mbid}`, { image: hint.commonsFile }, 7 * DAY_MS);
      const hit = await fromCommonsFile(hint.commonsFile, this.ua, this.fetchFn);
      if (hit) return hit;
    }
    if (hint.imageUrl) {
      const img = await fetchImageBytes(hint.imageUrl, this.ua, this.fetchFn);
      if (img) return { ...img, source: "musicbrainz" };
    }
    if (hint.wikiTitle) {
      const hit = await fromWikipediaSummary(hint.wikiTitle, this.ua, this.fetchFn);
      if (hit) return hit;
    }

    const name = nameHint || hint.name;
    if (this.lastfm?.enabled) {
      const url = await this.lastfm.artistImage({ mbid, name }).catch(() => null);
      const img = url ? await fetchImageBytes(url, this.ua, this.fetchFn) : null;
      if (img) return { ...img, source: "lastfm" };
    }
    if (name) {
      const itunes = await fromItunes(name, "musicArtist", this.ua, this.fetchFn);
      if (itunes) return itunes;
    }
    return null;
  }
}

export function defaultArtDir(dataDir: string) {
  return resolve(dataDir, "art");
}
