export type Availability = "owned" | "missing" | "downloading" | "queued" | "failed";
export type AlbumAvailability = "owned" | "partial" | "missing";

export type TrackItem = {
  recordingMbid: string;
  title: string;
  artistName: string;
  artistMbid: string | null;
  releaseMbid: string | null;
  releaseGroupMbid: string | null;
  albumTitle: string | null;
  coverUrl: string | null;
  durationSec: number | null;
  availability: Availability;
  jobId: string | null;
  progress: number | null;
};

export type AlbumItem = {
  /** Route id: a release MBID, a release-group MBID, or a `local:` key. */
  key: string;
  kind: "release" | "release-group" | "local";
  title: string;
  artistName: string;
  artistMbid: string | null;
  coverUrl: string | null;
  year: string | null;
  primaryType: string | null;
  availability: AlbumAvailability;
  ownedCount: number;
  trackCount: number | null;
};

export type ArtistItem = {
  artistMbid: string | null;
  name: string;
  imageUrl: string | null;
  disambiguation: string | null;
  trackCount: number | null;
  albumCount: number | null;
};

export const releaseCoverUrl = (mbid: string | null | undefined) =>
  mbid ? `/api/art/release/${mbid}` : null;

export const releaseGroupCoverUrl = (mbid: string | null | undefined) =>
  mbid ? `/api/art/release-group/${mbid}` : null;

export const artistImageUrl = (mbid: string | null | undefined, name?: string | null) => {
  if (!mbid) return null;
  const q = name?.trim() ? `?name=${encodeURIComponent(name.trim())}` : "";
  return `/api/art/artist/${mbid}${q}`;
};
