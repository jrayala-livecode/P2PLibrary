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

export type MbRelease = {
  id: string;
  title: string;
  artist: string;
  artistMbid: string | null;
  releaseGroupMbid: string | null;
  year: string | null;
  tracks: MbReleaseTrack[];
};

export type MbRecordingHit = {
  id: string;
  title: string;
  artist: string;
  artistMbid: string | null;
  lengthSec: number | null;
  score: number;
  releaseMbid: string | null;
  releaseTitle: string | null;
};

export type MbArtistHit = {
  id: string;
  name: string;
  score: number;
  disambiguation: string | null;
};

export type MbReleaseGroupHit = {
  id: string;
  title: string;
  artist: string;
  artistMbid: string | null;
  primaryType: string | null;
  year: string | null;
  score: number;
};

export type ArtistDetails = {
  id: string;
  name: string;
  imageUrl: string | null;
  bio: { text: string; source: string } | null;
  releaseGroups: Array<{
    id: string;
    title: string;
    primaryType: string | null;
    year: string | null;
  }>;
  topRecordings: Array<{
    id: string;
    title: string;
    artist: string;
    lengthSec: number | null;
    releaseMbid: string | null;
    releaseTitle: string | null;
  }>;
  /** True when the songs could not be fetched, as opposed to the artist having none. */
  topRecordingsUnavailable?: boolean;
  suggestedArtists: Array<{ id: string; name: string; imageUrl: string | null }>;
};

export type MbPage<T> = { total: number; offset: number; items: T[] };
export type MbPageOpts = { offset?: number; limit?: number };
export type MbReleaseKind = "release" | "release-group";

export interface MusicBrainzClient {
  searchRecordings(query: string, opts?: MbPageOpts): Promise<MbPage<MbRecordingHit>>;
  searchArtists(query: string, opts?: MbPageOpts): Promise<MbPage<MbArtistHit>>;
  searchReleaseGroups(query: string, opts?: MbPageOpts): Promise<MbPage<MbReleaseGroupHit>>;
  getArtist(mbid: string): Promise<ArtistDetails>;
  /** `kind` skips the failed release lookup when the id is known to be a release group. */
  getRelease(mbid: string, kind?: MbReleaseKind): Promise<MbRelease>;
  getRecording(mbid: string): Promise<MbRecording | null>;
  /** Artist image only when already cached; never triggers a network lookup. */
  cachedArtistImage(mbid: string): string | null;
  /** Genre and tag names for an artist. Empty when MusicBrainz has none. */
  artistTags(mbid: string): Promise<string[]>;
}

export { HttpMusicBrainz } from "./httpMusicBrainz.js";
export { FakeMusicBrainz } from "./fakeMusicBrainz.js";
export { MbNotFoundError, MbUnavailableError } from "./mbErrors.js";
