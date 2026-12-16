import type { Db } from "../db/client.js";

type CacheRow = { payload: string; expires_at: number };

export type MbRecording = {
  id: string;
  title: string;
  length: number | null;
  artist: string;
  artistMbid?: string;
  releaseId?: string;
  releaseTitle?: string;
};

export type MbReleaseTrack = {
  recordingMbid: string;
  title: string;
  lengthSec: number | null;
  position: number;
};

export type ArtistDetails = {
  id: string;
  name: string;
  imageUrl: string | null;
  bio: { text: string; source: string } | null;
  releaseGroups: Array<{ id: string; title: string; primaryType: string | null }>;
  topRecordings: Array<{
    id: string;
    title: string;
    artist: string;
    lengthSec: number | null;
  }>;
  suggestedArtists: Array<{ id: string; name: string; imageUrl: string | null }>;
};

export interface MusicBrainzClient {
  search(query: string): Promise<{
    artists: Array<{ id: string; name: string; score: number }>;
    recordings: Array<{
      id: string;
      title: string;
      artist: string;
      artistMbid?: string | null;
      lengthSec: number | null;
      score: number;
      releaseMbid?: string | null;
    }>;
  }>;
  getArtist(mbid: string): Promise<ArtistDetails>;
  getRelease(mbid: string): Promise<{
    id: string;
    title: string;
    artist: string;
    artistMbid?: string | null;
    releaseGroupMbid?: string | null;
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
        artistMbid: r["artist-credit"]?.[0]?.artist?.id ?? null,
        lengthSec: r.length != null ? Math.round(r.length / 1000) : null,
        score: r.score ?? 0,
        releaseMbid: r.releases?.[0]?.id ?? null,
      })),
    };
  }

  private async wikiBio(artistJson: any): Promise<{ text: string; source: string } | null> {
    const rels = artistJson.relations ?? [];
    const wiki = rels.find(
      (r: any) => r.type === "wikipedia" || r.type === "wikidata",
    );
    if (!wiki?.url?.resource) {
      if (artistJson.disambiguation) {
        return { text: artistJson.disambiguation, source: "musicbrainz" };
      }
      return null;
    }
    try {
      if (String(wiki.url.resource).includes("wikidata.org")) {
        const id = String(wiki.url.resource).split("/").pop();
        await this.throttle();
        const wd = await this.fetchFn(
          `https://www.wikidata.org/wiki/Special:EntityData/${id}.json`,
          { headers: { "User-Agent": this.userAgent, Accept: "application/json" } },
        );
        if (!wd.ok) return null;
        const data = await wd.json();
        const entity = data.entities?.[id!];
        const enWiki = entity?.sitelinks?.enwiki?.title;
        const image =
          entity?.claims?.P18?.[0]?.mainsnak?.datavalue?.value ?? null;
        if (image) {
          this.cacheSet(`artist-image-name:${artistJson.id}`, { image }, 7 * 864e5);
        }
        if (enWiki) {
          await this.throttle();
          const sum = await this.fetchFn(
            `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(enWiki)}`,
            { headers: { "User-Agent": this.userAgent, Accept: "application/json" } },
          );
          if (sum.ok) {
            const s = await sum.json();
            if (s.extract) return { text: s.extract, source: "wikipedia" };
          }
        }
      }
    } catch {
      /* ignore */
    }
    return artistJson.disambiguation
      ? { text: artistJson.disambiguation, source: "musicbrainz" }
      : null;
  }

  private async artistImage(artistJson: any, artistId: string): Promise<string | null> {
    const cached = this.cacheGet(`artist-image:${artistId}`) as { url?: string | null } | null;
    if (cached && "url" in cached) return cached.url ?? null;

    const named = this.cacheGet(`artist-image-name:${artistId}`) as { image?: string } | null;
    if (named?.image) {
      const file = encodeURIComponent(String(named.image).replace(/ /g, "_"));
      const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=500`;
      this.cacheSet(`artist-image:${artistId}`, { url }, 7 * 864e5);
      return url;
    }

    const rels = artistJson.relations ?? [];
    const imageRel = rels.find((r: any) => r.type === "image" && r.url?.resource);
    if (imageRel?.url?.resource) {
      this.cacheSet(`artist-image:${artistId}`, { url: imageRel.url.resource }, 7 * 864e5);
      return imageRel.url.resource;
    }
    this.cacheSet(`artist-image:${artistId}`, { url: null }, 864e5);
    return null;
  }

  async getArtist(mbid: string): Promise<ArtistDetails> {
    const json = await this.getJson(
      `artist/${mbid}?inc=release-groups+artist-rels+url-rels+annotation&fmt=json`,
      `artist:full:${mbid}`,
    );
    const bio = await this.wikiBio(json);
    const imageUrl = await this.artistImage(json, mbid);

    let topRecordings: ArtistDetails["topRecordings"] = [];
    try {
      const recs = await this.getJson(
        `recording?query=${encodeURIComponent(`arid:${mbid}`)}&fmt=json&limit=10`,
        `artist:top:${mbid}`,
      );
      topRecordings = (recs.recordings ?? []).map((r: any) => ({
        id: r.id,
        title: r.title,
        artist: json.name,
        lengthSec: r.length != null ? Math.round(r.length / 1000) : null,
      }));
    } catch {
      topRecordings = [];
    }

    const suggested: ArtistDetails["suggestedArtists"] = [];
    for (const rel of json.relations ?? []) {
      if (rel["target-type"] === "artist" && rel.artist?.id && rel.artist.id !== mbid) {
        suggested.push({
          id: rel.artist.id,
          name: rel.artist.name,
          imageUrl: null,
        });
      }
      if (suggested.length >= 8) break;
    }

    return {
      id: json.id,
      name: json.name,
      imageUrl,
      bio,
      releaseGroups: (json["release-groups"] ?? []).map((rg: any) => ({
        id: rg.id,
        title: rg.title,
        primaryType: rg["primary-type"] ?? null,
      })),
      topRecordings,
      suggestedArtists: suggested,
    };
  }

  async getRelease(mbid: string) {
    let json: any;
    try {
      json = await this.getJson(
        `release/${mbid}?inc=recordings+artist-credits+release-groups&fmt=json`,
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
        `release/${first}?inc=recordings+artist-credits+release-groups&fmt=json`,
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
      artistMbid: json["artist-credit"]?.[0]?.artist?.id ?? null,
      releaseGroupMbid: json["release-group"]?.id ?? null,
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
        artistMbid: json["artist-credit"]?.[0]?.artist?.id,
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
      artists?: Array<{
        id: string;
        name: string;
        score: number;
        bio?: string;
        imageUrl?: string | null;
        suggested?: Array<{ id: string; name: string }>;
      }>;
      recordings?: Array<{
        id: string;
        title: string;
        artist: string;
        artistMbid?: string;
        lengthSec: number | null;
        score: number;
        releaseMbid?: string;
      }>;
      releases?: Record<
        string,
        {
          id: string;
          title: string;
          artist: string;
          artistMbid?: string;
          releaseGroupMbid?: string;
          tracks: MbReleaseTrack[];
        }
      >;
    } = {},
  ) {}

  async search(query: string) {
    const q = query.toLowerCase();
    return {
      artists: (this.data.artists ?? []).filter((a) => a.name.toLowerCase().includes(q)),
      recordings: (this.data.recordings ?? [])
        .filter(
          (r) =>
            r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q),
        )
        .map((r) => ({
          ...r,
          artistMbid: r.artistMbid ?? null,
          releaseMbid: r.releaseMbid ?? null,
        })),
    };
  }

  async getArtist(mbid: string): Promise<ArtistDetails> {
    const artist = (this.data.artists ?? []).find((a) => a.id === mbid);
    const releases = Object.values(this.data.releases ?? {});
    return {
      id: mbid,
      name: artist?.name ?? "Artist",
      imageUrl: artist?.imageUrl ?? null,
      bio: artist?.bio ? { text: artist.bio, source: "fake" } : null,
      releaseGroups: releases.map((r) => ({
        id: r.releaseGroupMbid ?? r.id,
        title: r.title,
        primaryType: "Album",
      })),
      topRecordings: (this.data.recordings ?? [])
        .filter((r) => r.artistMbid === mbid || r.artist === artist?.name)
        .map((r) => ({
          id: r.id,
          title: r.title,
          artist: r.artist,
          lengthSec: r.lengthSec,
        })),
      suggestedArtists: (artist?.suggested ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        imageUrl: null,
      })),
    };
  }

  async getRelease(mbid: string) {
    const release = this.data.releases?.[mbid];
    if (!release) throw new Error("release not found");
    return {
      ...release,
      artistMbid: release.artistMbid ?? null,
      releaseGroupMbid: release.releaseGroupMbid ?? null,
    };
  }

  async getRecording(mbid: string) {
    const rec = (this.data.recordings ?? []).find((r) => r.id === mbid);
    if (!rec) return null;
    return {
      id: rec.id,
      title: rec.title,
      length: rec.lengthSec,
      artist: rec.artist,
      artistMbid: rec.artistMbid,
      releaseId: rec.releaseMbid,
    };
  }
}
