import type { Db } from "../db/client.js";
import { readTags, writeTags, type CachedTags } from "../db/repos/radio.js";
import type { LastFmClient } from "../discovery/lastfm.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";

const artistKey = (name: string, mbid: string | null) => (mbid || name).toLowerCase();

/** Genre and mood tags, Last.fm first, MusicBrainz when Last.fm is empty. */
export class TagBook {
  constructor(
    private readonly db: Db,
    private readonly lastfm: LastFmClient,
    private readonly mb: MusicBrainzClient,
  ) {}

  async artist(name: string, mbid: string | null): Promise<CachedTags> {
    const key = artistKey(name, mbid);
    const cached = readTags(this.db, key);
    if (cached) return cached;
    let tags: string[] = [];
    let listeners: number | null = null;
    if (this.lastfm.enabled) {
      tags = await this.lastfm.topTags({ artist: name, mbid }).catch(() => []);
      listeners = await this.lastfm.artistListeners({ artist: name, mbid }).catch(() => null);
    }
    if (tags.length === 0 && mbid) {
      tags = await this.mb.artistTags(mbid).catch(() => []);
    }
    writeTags(this.db, key, tags, listeners);
    return { tags, listeners };
  }

  async track(artist: string, title: string, mbid: string | null): Promise<string[]> {
    if (this.lastfm.enabled) {
      const tags = await this.lastfm
        .topTags({ artist, track: title, mbid })
        .catch(() => []);
      if (tags.length > 0) return tags;
    }
    return (await this.artist(artist, mbid)).tags;
  }
}
