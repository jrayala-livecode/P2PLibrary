import type { Db } from "../db/client.js";
import { MbNotFoundError, isNotFound } from "./mbErrors.js";
import { MbTransport, type MbTransportOptions } from "./mbTransport.js";
import { cachedArtistImage, loadArtist } from "./mbArtist.js";
import { mbYear, searchArtists, searchRecordings, searchReleaseGroups } from "./mbSearch.js";
import type {
  MbPageOpts,
  MbRecording,
  MbRelease,
  MbReleaseKind,
  MbReleaseTrack,
  MusicBrainzClient,
} from "./musicbrainz.js";

const RELEASE_INC = "inc=recordings+artist-credits+release-groups&fmt=json";

export class HttpMusicBrainz implements MusicBrainzClient {
  private readonly t: MbTransport;

  constructor(
    db: Db,
    userAgent: string,
    fetchFn: typeof fetch = fetch,
    opts: MbTransportOptions = {},
  ) {
    this.t = new MbTransport(db, userAgent, fetchFn, opts);
  }

  searchRecordings(query: string, opts?: MbPageOpts) {
    return searchRecordings(this.t, query, opts);
  }

  searchArtists(query: string, opts?: MbPageOpts) {
    return searchArtists(this.t, query, opts);
  }

  searchReleaseGroups(query: string, opts?: MbPageOpts) {
    return searchReleaseGroups(this.t, query, opts);
  }

  getArtist(mbid: string) {
    return loadArtist(this.t, mbid);
  }

  cachedArtistImage(mbid: string) {
    return cachedArtistImage(this.t, mbid);
  }

  async artistTags(mbid: string): Promise<string[]> {
    try {
      const json = await this.t.getJson(
        `artist/${mbid}?inc=genres+tags&fmt=json`,
        `artist:tags:${mbid}`,
      );
      const names = [...(json.genres ?? []), ...(json.tags ?? [])]
        .map((t: { name?: string }) => t.name?.toLowerCase())
        .filter((n: string | undefined): n is string => Boolean(n));
      return [...new Set(names)].slice(0, 8);
    } catch {
      return [];
    }
  }

  /** Official release of a group when there is one, otherwise its first release. */
  private async releaseOfGroup(mbid: string): Promise<any> {
    const rg = await this.t.getJson(
      `release-group/${mbid}?inc=releases&fmt=json`,
      `release-group:${mbid}`,
    );
    const releases: any[] = rg.releases ?? [];
    const pick = releases.find((r) => r.status === "Official") ?? releases[0];
    if (!pick?.id) throw new MbNotFoundError("no releases in group");
    return this.t.getJson(`release/${pick.id}?${RELEASE_INC}`, `release:${pick.id}`);
  }

  async getRelease(mbid: string, kind?: MbReleaseKind): Promise<MbRelease> {
    let json: any;
    if (kind === "release-group") {
      json = await this.releaseOfGroup(mbid);
    } else {
      try {
        json = await this.t.getJson(`release/${mbid}?${RELEASE_INC}`, `release:${mbid}`);
      } catch (err) {
        // Only "no such release" means the id may be a release group; a busy server does not.
        if (kind === "release" || !isNotFound(err)) throw err;
        json = await this.releaseOfGroup(mbid);
      }
    }
    const tracks: MbReleaseTrack[] = [];
    for (const media of json.media ?? []) {
      for (const t of media.tracks ?? []) {
        const length = t.length ?? t.recording?.length;
        tracks.push({
          recordingMbid: t.recording?.id,
          title: t.title ?? t.recording?.title,
          lengthSec: length != null ? Math.round(length / 1000) : null,
          position: tracks.length + 1,
        });
      }
    }
    return {
      id: json.id,
      title: json.title,
      artist: json["artist-credit"]?.[0]?.name ?? "Unknown",
      artistMbid: json["artist-credit"]?.[0]?.artist?.id ?? null,
      releaseGroupMbid: json["release-group"]?.id ?? null,
      year: mbYear(json.date ?? json["release-group"]?.["first-release-date"]),
      tracks: tracks.filter((t) => t.recordingMbid),
    };
  }

  /** `null` when MusicBrainz has no such recording; throws when it cannot be asked. */
  async getRecording(mbid: string): Promise<MbRecording | null> {
    try {
      const json = await this.t.getJson(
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
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }
}
