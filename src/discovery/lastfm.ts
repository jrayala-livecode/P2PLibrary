export type LfArtist = { name: string; mbid: string | null; match: number; imageUrl: string | null };
export type LfAlbum = { name: string; artist: string; mbid: string | null; match: number; imageUrl: string | null };
export type LfTrack = {
  name: string;
  artist: string;
  mbid: string | null;
  match: number;
  durationSec: number | null;
};

export type LfNowPlaying = {
  artist: string;
  track: string;
  album?: string | null;
  durationSec?: number | null;
  mbid?: string | null;
};

export type LfScrobble = LfNowPlaying & { startedAt: number };

export type LfSession = { key: string; name: string };

/** Last.fm lookups and scrobbling. Public methods work with only an API key. */
export interface LastFmClient {
  enabled: boolean;
  /** Auth and scrobble need a secret and a user session. */
  canScrobble: boolean;
  similarArtists(name: string): Promise<LfArtist[]>;
  similarAlbums(artist: string, album: string): Promise<LfAlbum[]>;
  similarTracks(artist: string, title: string): Promise<LfTrack[]>;
  /** Best available image for an artist (by MBID and/or name). */
  artistImage(opts: { mbid?: string | null; name?: string | null }): Promise<string | null>;
  /** Best available image for an album. */
  albumImage(opts: {
    mbid?: string | null;
    artist?: string | null;
    album?: string | null;
  }): Promise<string | null>;
  /** Genre and mood tags, strongest first. Empty when Last.fm has none. */
  topTags(opts: { artist: string; track?: string | null; mbid?: string | null }): Promise<string[]>;
  /** Listener count, or null when Last.fm does not say. */
  artistListeners(opts: { artist: string; mbid?: string | null }): Promise<number | null>;
  authToken(): Promise<string>;
  authUrl(token: string): string;
  sessionFromToken(token: string): Promise<LfSession>;
  updateNowPlaying(sessionKey: string, play: LfNowPlaying): Promise<void>;
  scrobble(sessionKey: string, play: LfScrobble): Promise<void>;
}

export { HttpLastFm } from "./httpLastFm.js";
export { FakeLastFm } from "./fakeLastFm.js";
export { lastFmSig } from "./lastfmSig.js";
