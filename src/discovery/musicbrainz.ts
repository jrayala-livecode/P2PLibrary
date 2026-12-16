import type { Db } from "../db/client.js";

type CacheRow = { payload: string; expires_at: number };

export type MbRecording = {
  id: string;
  title: string;
  length: number | null;
  artist: string;
  releaseId?: string;
  releaseTitle?: string;
};

export type MbReleaseTrack = {
  recordingMbid: string;
  title: string;
  lengthSec: number | null;
  position: number;
};

export interface MusicBrainzClient {
  search(query: string): Promise<{
    artists: Array<{ id: string; name: string; score: number }>;
    recordings: Array<{
      id: string;
      title: string;
      artist: string;
      lengthSec: number | null;
      score: number;
    }>;
  }>;
  getArtist(mbid: string): Promise<{
    id: string;
    name: string;
    releaseGroups: Array<{ id: string; title: string; primaryType: string | null }>;
  }>;
  getRelease(mbid: string): Promise<{
    id: string;
    title: string;
    artist: string;
    tracks: MbReleaseTrack[];
  }>;
  getRecording(mbid: string): Promise<MbRecording | null>;
}

const MIN_INTERVAL_MS = 1100;

export class HttpMusicBrainz implements MusicBrainzClient {
  private lastCall = 0;

  constructor(
    private readonly db: Db,
    private readonly userAgent: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  private async throttle() {
    const wait = MIN_INTERVAL_MS - (Date.now() - this.lastCall);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.lastCall = Date.now();
  }

  private cacheGet(key: string): unknown | null {
    const row = this.db.prepare("SELECT payload, expires_at FROM mb_cache WHERE cache_key = ?").get(key) as
      | CacheRow
      | undefined;
    if (!row || row.expires_at < Date.now()) return null;
    return JSON.parse(row.payload);
  }

  private cacheSet(key: string, payload: unknown, ttlMs = 1000 * 60 * 60 * 24) {
    this.db
      .prepare(
        `INSERT INTO mb_cache (cache_key, payload, expires_at) VALUES (?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`,
      )
      .run(key, JSON.stringify(payload), Date.now() + ttlMs);
  }

  private async getJson(path: string, cacheKey: string): Promise<any> {
    const cached = this.cacheGet(cacheKey);
    if (cached) return cached;
    await this.throttle();
    const res = await this.fetchFn(`https://musicbrainz.org/ws/2/${path}`, {
      headers: {
        "User-Agent": this.userAgent,
        Accept: "application/json",
      },
    });
    if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
    const json = await res.json();
    this.cacheSet(cacheKey, json);
    return json;
  }

  async search(query: string) {
    const q = query.trim();
    const artistsJson = await this.getJson(
      `artist?query=${encodeURIComponent(q)}&fmt=json&limit=8`,
      `search:artist:${q}`,
    );
    const recordingsJson = await this.getJson(
      `recording?query=${encodeURIComponent(q)}&fmt=json&limit=12`,
      `search:recording:${q}`,
    );
    return {
      artists: (artistsJson.artists ?? []).map((a: any) => ({
        id: a.id,
        name: a.name,
        score: a.score ?? 0,
      })),
      recordings: (recordingsJson.recordings ?? []).map((r: any) => ({
        id: r.id,
        title: r.title,
        artist: r["artist-credit"]?.[0]?.name ?? "Unknown",
        lengthSec: r.length != null ? Math.round(r.length / 1000) : null,
        score: r.score ?? 0,
      })),
    };
  }

  async getArtist(mbid: string) {
    const json = await this.getJson(
      `artist/${mbid}?inc=release-groups&fmt=json`,
      `artist:${mbid}`,
    );
    return {
      id: json.id,
      name: json.name,
      releaseGroups: (json["release-groups"] ?? []).map((rg: any) => ({
        id: rg.id,
        title: rg.title,
        primaryType: rg["primary-type"] ?? null,
      })),
    };
  }

  async getRelease(mbid: string) {
    let json: any;
    try {
      json = await this.getJson(
        `release/${mbid}?inc=recordings+artist-credits&fmt=json`,
        `release:${mbid}`,
      );
    } catch {
      const rg = await this.getJson(
        `release-group/${mbid}?inc=releases&fmt=json`,
        `release-group:${mbid}`,
      );
      const first = rg.releases?.[0]?.id;
      if (!first) throw new Error("no releases in group");
      json = await this.getJson(
        `release/${first}?inc=recordings+artist-credits&fmt=json`,
        `release:${first}`,
      );
    }
    const tracks: MbReleaseTrack[] = [];
    for (const media of json.media ?? []) {
      for (const t of media.tracks ?? []) {
        tracks.push({
          recordingMbid: t.recording?.id,
          title: t.title ?? t.recording?.title,
          lengthSec:
            t.length != null
              ? Math.round(t.length / 1000)
              : t.recording?.length != null
                ? Math.round(t.recording.length / 1000)
                : null,
          position: Number(t.position ?? tracks.length + 1),
        });
      }
    }
    return {
      id: json.id,
      title: json.title,
      artist: json["artist-credit"]?.[0]?.name ?? "Unknown",
      tracks: tracks.filter((t) => t.recordingMbid),
    };
  }

  async getRecording(mbid: string): Promise<MbRecording | null> {
    try {
      const json = await this.getJson(
        `recording/${mbid}?inc=artists+releases&fmt=json`,
        `recording:${mbid}`,
      );
      return {
        id: json.id,
        title: json.title,
        length: json.length != null ? Math.round(json.length / 1000) : null,
        artist: json["artist-credit"]?.[0]?.name ?? "Unknown",
        releaseId: json.releases?.[0]?.id,
        releaseTitle: json.releases?.[0]?.title,
      };
    } catch {
      return null;
    }
  }
}

export class FakeMusicBrainz implements MusicBrainzClient {
  constructor(
    private readonly data: {
      artists?: Array<{ id: string; name: string; score: number }>;
      recordings?: Array<{
        id: string;
        title: string;
        artist: string;
        lengthSec: number | null;
        score: number;
      }>;
      releases?: Record<
        string,
        { id: string; title: string; artist: string; tracks: MbReleaseTrack[] }
      >;
    } = {},
  ) {}

  async search(query: string) {
    const q = query.toLowerCase();
    return {
      artists: (this.data.artists ?? []).filter((a) => a.name.toLowerCase().includes(q)),
      recordings: (this.data.recordings ?? []).filter(
        (r) =>
          r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q),
      ),
    };
  }

  async getArtist(mbid: string) {
    const artist = (this.data.artists ?? []).find((a) => a.id === mbid);
    return {
      id: mbid,
      name: artist?.name ?? "Artist",
      releaseGroups: Object.values(this.data.releases ?? {}).map((r) => ({
        id: r.id,
        title: r.title,
        primaryType: "Album",
      })),
    };
  }

  async getRelease(mbid: string) {
    const release = this.data.releases?.[mbid];
    if (!release) throw new Error("release not found");
    return release;
  }

  async getRecording(mbid: string) {
    const rec = (this.data.recordings ?? []).find((r) => r.id === mbid);
    if (!rec) return null;
    return {
      id: rec.id,
      title: rec.title,
      length: rec.lengthSec,
      artist: rec.artist,
    };
  }
}
