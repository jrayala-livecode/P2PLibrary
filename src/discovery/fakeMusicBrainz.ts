import type {
  ArtistDetails,
  MbPage,
  MbPageOpts,
  MbRecording,
  MbRelease,
  MbReleaseKind,
  MbReleaseTrack,
  MusicBrainzClient,
} from "./musicbrainz.js";
import { MbNotFoundError, MbUnavailableError } from "./mbErrors.js";

export type FakeMbData = {
  artists?: Array<{
    id: string;
    name: string;
    score: number;
    bio?: string;
    imageUrl?: string | null;
    suggested?: Array<{ id: string; name: string }>;
    tags?: string[];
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
      year?: string;
      tracks: MbReleaseTrack[];
    }
  >;
};

function page<T>(all: T[], opts: MbPageOpts = {}): MbPage<T> {
  const offset = Math.max(0, opts.offset ?? 0);
  const limit = Math.max(1, Math.min(100, opts.limit ?? 25));
  return { total: all.length, offset, items: all.slice(offset, offset + limit) };
}

/** In-memory MusicBrainz used by tests and the e2e server. */
export class FakeMusicBrainz implements MusicBrainzClient {
  private outage = 0;

  constructor(private readonly data: FakeMbData = {}) {}

  /** Makes the next `calls` requests fail the way a busy MusicBrainz does. */
  failNext(calls: number) {
    this.outage = calls;
  }

  private gate() {
    if (this.outage <= 0) return;
    this.outage -= 1;
    throw new MbUnavailableError("musicbrainz.org 503", 1);
  }

  private releases() {
    return Object.values(this.data.releases ?? {});
  }

  async searchRecordings(query: string, opts?: MbPageOpts) {
    this.gate();
    const q = query.toLowerCase();
    const hits = (this.data.recordings ?? [])
      .filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q))
      .map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        artistMbid: r.artistMbid ?? null,
        lengthSec: r.lengthSec,
        score: r.score,
        releaseMbid: r.releaseMbid ?? null,
        releaseTitle: r.releaseMbid ? (this.data.releases?.[r.releaseMbid]?.title ?? null) : null,
      }));
    return page(hits, opts);
  }

  async searchArtists(query: string, opts?: MbPageOpts) {
    this.gate();
    const q = query.toLowerCase();
    const hits = (this.data.artists ?? [])
      .filter((a) => a.name.toLowerCase().includes(q))
      .map((a) => ({ id: a.id, name: a.name, score: a.score, disambiguation: null }));
    return page(hits, opts);
  }

  async searchReleaseGroups(query: string, opts?: MbPageOpts) {
    this.gate();
    const q = query.toLowerCase();
    const hits = this.releases()
      .filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q))
      .map((r) => ({
        id: r.releaseGroupMbid ?? r.id,
        title: r.title,
        artist: r.artist,
        artistMbid: r.artistMbid ?? null,
        primaryType: "Album",
        year: r.year ?? null,
        score: 100,
      }));
    return page(hits, opts);
  }

  async getArtist(mbid: string): Promise<ArtistDetails> {
    this.gate();
    const artist = (this.data.artists ?? []).find((a) => a.id === mbid);
    return {
      id: mbid,
      name: artist?.name ?? "Artist",
      imageUrl: artist?.imageUrl ?? null,
      bio: artist?.bio ? { text: artist.bio, source: "fake" } : null,
      releaseGroups: this.releases()
        .filter((r) => !r.artistMbid || r.artistMbid === mbid)
        .map((r) => ({
          id: r.releaseGroupMbid ?? r.id,
          title: r.title,
          primaryType: "Album",
          year: r.year ?? null,
        })),
      topRecordings: (this.data.recordings ?? [])
        .filter((r) => r.artistMbid === mbid || r.artist === artist?.name)
        .slice(0, 20)
        .map((r) => ({
          id: r.id,
          title: r.title,
          artist: r.artist,
          lengthSec: r.lengthSec,
          releaseMbid: r.releaseMbid ?? null,
          releaseTitle: r.releaseMbid ? (this.data.releases?.[r.releaseMbid]?.title ?? null) : null,
        })),
      suggestedArtists: (artist?.suggested ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        imageUrl: null,
      })),
    };
  }

  async getRelease(mbid: string, _kind?: MbReleaseKind): Promise<MbRelease> {
    this.gate();
    const release =
      this.data.releases?.[mbid] ?? this.releases().find((r) => r.releaseGroupMbid === mbid);
    if (!release) throw new MbNotFoundError("release not found");
    return {
      id: release.id,
      title: release.title,
      artist: release.artist,
      artistMbid: release.artistMbid ?? null,
      releaseGroupMbid: release.releaseGroupMbid ?? null,
      year: release.year ?? null,
      tracks: release.tracks,
    };
  }

  async getRecording(mbid: string): Promise<MbRecording | null> {
    this.gate();
    const rec = (this.data.recordings ?? []).find((r) => r.id === mbid);
    if (!rec) return null;
    return {
      id: rec.id,
      title: rec.title,
      length: rec.lengthSec,
      artist: rec.artist,
      artistMbid: rec.artistMbid,
      releaseId: rec.releaseMbid,
      releaseTitle: rec.releaseMbid ? this.data.releases?.[rec.releaseMbid]?.title : undefined,
    };
  }

  cachedArtistImage(mbid: string): string | null {
    return (this.data.artists ?? []).find((a) => a.id === mbid)?.imageUrl ?? null;
  }

  async artistTags(mbid: string): Promise<string[]> {
    this.gate();
    return (this.data.artists ?? []).find((a) => a.id === mbid)?.tags ?? [];
  }
}
