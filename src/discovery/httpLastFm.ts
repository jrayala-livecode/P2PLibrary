import type {
  LastFmClient,
  LfAlbum,
  LfArtist,
  LfNowPlaying,
  LfScrobble,
  LfSession,
  LfTrack,
} from "./lastfm.js";
import { lastFmSig } from "./lastfmSig.js";

const API = "https://ws.audioscrobbler.com/2.0/";

type Opts = {
  fetchFn?: typeof fetch;
  minIntervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

function imageOf(images: Array<{ size: string; "#text": string }> | undefined): string | null {
  if (!images?.length) return null;
  const prefer = ["extralarge", "large", "medium", "small"];
  for (const size of prefer) {
    const hit = images.find((i) => i.size === size && i["#text"]);
    if (hit) return hit["#text"];
  }
  return images.find((i) => i["#text"])?.["#text"] ?? null;
}

export class HttpLastFm implements LastFmClient {
  private lastAt = 0;
  private readonly fetchFn: typeof fetch;
  private readonly minIntervalMs: number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(
    private readonly apiKey: string,
    private readonly apiSecret: string,
    opts: Opts = {},
  ) {
    this.fetchFn = opts.fetchFn ?? fetch;
    this.minIntervalMs = opts.minIntervalMs ?? 220;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  get enabled() {
    return Boolean(this.apiKey);
  }

  get canScrobble() {
    return Boolean(this.apiKey && this.apiSecret);
  }

  private async throttle() {
    const wait = this.minIntervalMs - (Date.now() - this.lastAt);
    if (wait > 0) await this.sleep(wait);
    this.lastAt = Date.now();
  }

  private async get(method: string, params: Record<string, string>, sign = false) {
    if (!this.apiKey) return null;
    await this.throttle();
    const body: Record<string, string> = { method, api_key: this.apiKey, format: "json", ...params };
    if (sign) {
      if (!this.apiSecret) throw new Error("lastfm_secret_missing");
      body.api_sig = lastFmSig(body, this.apiSecret);
    }
    const url = `${API}?${new URLSearchParams(body)}`;
    const res = await this.fetchFn(url);
    if (!res.ok) throw new Error(`lastfm ${method} ${res.status}`);
    const json = (await res.json()) as { error?: number; message?: string };
    // Error 33 = API key lacks Last.fm Pro; treat as empty so MusicBrainz can fill in.
    if (json.error === 33) return null;
    if (json.error) throw new Error(`lastfm ${method}: ${json.message ?? json.error}`);
    return json;
  }

  private async post(method: string, params: Record<string, string>) {
    if (!this.canScrobble) throw new Error("lastfm_secret_missing");
    await this.throttle();
    const body: Record<string, string> = { method, api_key: this.apiKey, ...params };
    body.api_sig = lastFmSig(body, this.apiSecret);
    body.format = "json";
    const res = await this.fetchFn(API, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body),
    });
    if (!res.ok) throw new Error(`lastfm ${method} ${res.status}`);
    const json = (await res.json()) as { error?: number; message?: string };
    if (json.error) throw new Error(`lastfm ${method}: ${json.message ?? json.error}`);
    return json;
  }

  async similarArtists(name: string): Promise<LfArtist[]> {
    const json = (await this.get("artist.getSimilar", { artist: name, limit: "40" })) as any;
    if (!json?.similarartists) return [];
    return (json.similarartists?.artist ?? []).map((a: any) => ({
      name: a.name,
      mbid: a.mbid || null,
      match: Number(a.match) || 0,
      imageUrl: imageOf(a.image),
    }));
  }

  async similarAlbums(artist: string, album: string): Promise<LfAlbum[]> {
    const json = (await this.get("album.getSimilar", { artist, album, limit: "20" })) as any;
    if (!json?.similaralbums) return [];
    return (json.similaralbums?.album ?? []).map((a: any) => ({
      name: a.name,
      artist: a.artist?.name ?? a.artist ?? "",
      mbid: a.mbid || null,
      match: Number(a.match) || 0,
      imageUrl: imageOf(a.image),
    }));
  }

  async similarTracks(artist: string, title: string): Promise<LfTrack[]> {
    const json = (await this.get("track.getSimilar", { artist, track: title, limit: "20" })) as any;
    if (!json?.similartracks) return [];
    return (json.similartracks?.track ?? []).map((t: any) => ({
      name: t.name,
      artist: t.artist?.name ?? t.artist ?? "",
      mbid: t.mbid || null,
      match: Number(t.match) || 0,
      durationSec: t.duration ? Number(t.duration) || null : null,
    }));
  }

  async artistImage(opts: { mbid?: string | null; name?: string | null }): Promise<string | null> {
    const params: Record<string, string> = {};
    if (opts.mbid) params.mbid = opts.mbid;
    else if (opts.name) params.artist = opts.name;
    else return null;
    const json = (await this.get("artist.getInfo", params)) as any;
    return imageOf(json?.artist?.image) ?? null;
  }

  async albumImage(opts: {
    mbid?: string | null;
    artist?: string | null;
    album?: string | null;
  }): Promise<string | null> {
    const params: Record<string, string> = {};
    if (opts.mbid) params.mbid = opts.mbid;
    else if (opts.artist && opts.album) {
      params.artist = opts.artist;
      params.album = opts.album;
    } else return null;
    const json = (await this.get("album.getInfo", params)) as any;
    return imageOf(json?.album?.image) ?? null;
  }

  async topTags(opts: { artist: string; track?: string | null; mbid?: string | null }): Promise<string[]> {
    const params: Record<string, string> = {};
    if (opts.mbid && !opts.track) params.mbid = opts.mbid;
    else params.artist = opts.artist;
    if (opts.track) params.track = opts.track;
    const method = opts.track ? "track.getTopTags" : "artist.getTopTags";
    const json = (await this.get(method, params).catch(() => null)) as {
      toptags?: { tag?: Array<{ name?: string; count?: number }> };
    } | null;
    const tags = json?.toptags?.tag ?? [];
    return tags
      .filter((t) => t.name && (t.count == null || Number(t.count) > 0))
      .slice(0, 8)
      .map((t) => String(t.name).toLowerCase());
  }

  async artistListeners(opts: { artist: string; mbid?: string | null }): Promise<number | null> {
    const params: Record<string, string> = opts.mbid ? { mbid: opts.mbid } : { artist: opts.artist };
    const json = (await this.get("artist.getInfo", params).catch(() => null)) as {
      artist?: { stats?: { listeners?: string } };
    } | null;
    const n = Number(json?.artist?.stats?.listeners);
    return Number.isFinite(n) ? n : null;
  }

  async authToken(): Promise<string> {
    const json = (await this.get("auth.getToken", {}, true)) as { token?: string };
    if (!json?.token) throw new Error("lastfm_token_failed");
    return json.token;
  }

  authUrl(token: string): string {
    return `https://www.last.fm/api/auth/?api_key=${encodeURIComponent(this.apiKey)}&token=${encodeURIComponent(token)}`;
  }

  async sessionFromToken(token: string): Promise<LfSession> {
    const json = (await this.get("auth.getSession", { token }, true)) as {
      session?: { key: string; name: string };
    };
    if (!json?.session?.key) throw new Error("lastfm_session_failed");
    return { key: json.session.key, name: json.session.name };
  }

  async updateNowPlaying(sessionKey: string, play: LfNowPlaying): Promise<void> {
    await this.post("track.updateNowPlaying", {
      sk: sessionKey,
      artist: play.artist,
      track: play.track,
      ...(play.album ? { album: play.album } : {}),
      ...(play.durationSec != null ? { duration: String(Math.round(play.durationSec)) } : {}),
      ...(play.mbid ? { mbid: play.mbid } : {}),
    });
  }

  async scrobble(sessionKey: string, play: LfScrobble): Promise<void> {
    await this.post("track.scrobble", {
      sk: sessionKey,
      "artist[0]": play.artist,
      "track[0]": play.track,
      "timestamp[0]": String(Math.floor(play.startedAt / 1000)),
      ...(play.album ? { "album[0]": play.album } : {}),
      ...(play.durationSec != null ? { "duration[0]": String(Math.round(play.durationSec)) } : {}),
      ...(play.mbid ? { "mbid[0]": play.mbid } : {}),
    });
  }
}
