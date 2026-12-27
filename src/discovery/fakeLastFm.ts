import type {
  LastFmClient,
  LfAlbum,
  LfArtist,
  LfNowPlaying,
  LfScrobble,
  LfSession,
  LfTrack,
} from "./lastfm.js";

export type FakeLfData = {
  similarArtists?: Record<string, LfArtist[]>;
  similarAlbums?: Record<string, LfAlbum[]>;
  similarTracks?: Record<string, LfTrack[]>;
  artistImages?: Record<string, string>;
  albumImages?: Record<string, string>;
  tags?: Record<string, string[]>;
  listeners?: Record<string, number>;
};

/** In-memory Last.fm for tests; scrobble calls are recorded. */
export class FakeLastFm implements LastFmClient {
  public nowPlaying: LfNowPlaying[] = [];
  public scrobbles: LfScrobble[] = [];
  public sessions: LfSession[] = [];
  private tokenN = 0;

  constructor(
    private readonly data: FakeLfData = {},
    public enabled = true,
    public canScrobble = true,
  ) {}

  async similarArtists(name: string) {
    const key = name.toLowerCase();
    if (this.data.similarArtists?.[key]) return this.data.similarArtists[key];
    // Default pool so Explore seeds work for any library artist name in tests.
    if (this.data.similarArtists?.["*"]) return this.data.similarArtists["*"];
    return [];
  }
  async similarAlbums(artist: string, album: string) {
    return this.data.similarAlbums?.[`${artist.toLowerCase()}|${album.toLowerCase()}`] ?? [];
  }
  async similarTracks(artist: string, title: string) {
    return this.data.similarTracks?.[`${artist.toLowerCase()}|${title.toLowerCase()}`] ?? [];
  }
  async artistImage(opts: { mbid?: string | null; name?: string | null }) {
    if (opts.mbid && this.data.artistImages?.[opts.mbid]) return this.data.artistImages[opts.mbid];
    if (opts.name && this.data.artistImages?.[opts.name.toLowerCase()]) {
      return this.data.artistImages[opts.name.toLowerCase()];
    }
    return null;
  }
  async albumImage(opts: { mbid?: string | null; artist?: string | null; album?: string | null }) {
    if (opts.mbid && this.data.albumImages?.[opts.mbid]) return this.data.albumImages[opts.mbid];
    if (opts.artist && opts.album) {
      const key = `${opts.artist.toLowerCase()}|${opts.album.toLowerCase()}`;
      return this.data.albumImages?.[key] ?? null;
    }
    return null;
  }
  async topTags(opts: { artist: string; track?: string | null }) {
    const key = opts.track
      ? `${opts.artist.toLowerCase()}|${opts.track.toLowerCase()}`
      : opts.artist.toLowerCase();
    return this.data.tags?.[key] ?? this.data.tags?.["*"] ?? [];
  }
  async artistListeners(opts: { artist: string }) {
    const hit = this.data.listeners?.[opts.artist.toLowerCase()];
    return hit ?? null;
  }
  async authToken() {
    this.tokenN += 1;
    return `token-${this.tokenN}`;
  }
  authUrl(token: string) {
    return `https://www.last.fm/api/auth/?api_key=fake&token=${token}`;
  }
  async sessionFromToken(token: string) {
    const session = { key: `sk-${token}`, name: "testuser" };
    this.sessions.push(session);
    return session;
  }
  async updateNowPlaying(_sk: string, play: LfNowPlaying) {
    this.nowPlaying.push(play);
  }
  async scrobble(_sk: string, play: LfScrobble) {
    this.scrobbles.push(play);
  }
}
