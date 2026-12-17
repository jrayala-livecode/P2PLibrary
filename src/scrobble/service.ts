import type { Db } from "../db/client.js";
import { getSetting, setSetting } from "../db/repos/settings.js";
import type { LastFmClient, LfNowPlaying } from "../discovery/lastfm.js";
import { shouldScrobble } from "./gate.js";

const SESSION_KEY = "lastfm_session";
const USER_KEY = "lastfm_user";

type PlayState = {
  recordingMbid: string;
  artist: string;
  track: string;
  album: string | null;
  durationSec: number | null;
  startedAt: number;
  nowPlayingSent: boolean;
  scrobbled: boolean;
};

/** One play at a time; survives seeks within the same recording start. */
export class ScrobbleService {
  private current: PlayState | null = null;

  constructor(
    private readonly db: Db,
    private readonly lf: LastFmClient,
  ) {}

  get connectedUser(): string | null {
    return getSetting(this.db, USER_KEY) || null;
  }

  get sessionKey(): string | null {
    return getSetting(this.db, SESSION_KEY) || null;
  }

  get status() {
    return {
      enabled: this.lf.enabled,
      canConnect: this.lf.canScrobble,
      user: this.connectedUser,
    };
  }

  connect(sessionKey: string, user: string) {
    setSetting(this.db, SESSION_KEY, sessionKey);
    setSetting(this.db, USER_KEY, user);
  }

  disconnect() {
    setSetting(this.db, SESSION_KEY, "");
    setSetting(this.db, USER_KEY, "");
  }

  /**
   * Progress of the song that is playing. Sends Now Playing once and scrobbles once
   * when the half-or-4-minute rule is met.
   */
  async progress(input: {
    recordingMbid: string;
    artist: string;
    track: string;
    album?: string | null;
    durationSec?: number | null;
    positionSec: number;
  }): Promise<{ nowPlaying: boolean; scrobbled: boolean }> {
    const sk = this.sessionKey;
    if (!sk || !this.lf.canScrobble) return { nowPlaying: false, scrobbled: false };

    if (!this.current || this.current.recordingMbid !== input.recordingMbid) {
      this.current = {
        recordingMbid: input.recordingMbid,
        artist: input.artist,
        track: input.track,
        album: input.album ?? null,
        durationSec: input.durationSec ?? null,
        startedAt: Date.now(),
        nowPlayingSent: false,
        scrobbled: false,
      };
    } else if (input.durationSec != null) {
      this.current.durationSec = input.durationSec;
    }

    const play: LfNowPlaying = {
      artist: this.current.artist,
      track: this.current.track,
      album: this.current.album,
      durationSec: this.current.durationSec,
      mbid: this.current.recordingMbid.includes("-") ? this.current.recordingMbid : null,
    };

    if (!this.current.nowPlayingSent) {
      try {
        await this.lf.updateNowPlaying(sk, play);
        this.current.nowPlayingSent = true;
      } catch {
        /* soft-fail: try again next tick */
      }
    }

    if (!this.current.scrobbled && shouldScrobble(input.positionSec, this.current.durationSec)) {
      try {
        await this.lf.scrobble(sk, { ...play, startedAt: this.current.startedAt });
        this.current.scrobbled = true;
      } catch {
        /* soft-fail */
      }
    }

    return { nowPlaying: this.current.nowPlayingSent, scrobbled: this.current.scrobbled };
  }
}
