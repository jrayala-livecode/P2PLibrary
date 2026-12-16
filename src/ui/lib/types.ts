export type Availability = "owned" | "missing" | "downloading" | "queued" | "failed" | "partial";

export type CatalogTrack = {
  recordingMbid: string;
  title: string;
  artistName: string;
  artistMbid?: string | null;
  releaseMbid?: string | null;
  releaseGroupMbid?: string | null;
  coverUrl?: string | null;
  durationSec?: number | null;
  availability: Availability;
  jobId?: string | null;
};

export type CatalogAlbum = {
  releaseMbid?: string | null;
  releaseGroupMbid: string;
  title: string;
  artistName: string;
  artistMbid?: string | null;
  coverUrl?: string | null;
  availability: Availability;
  ownedCount?: number;
  trackCount?: number;
};

export type CatalogArtist = {
  artistMbid: string;
  name: string;
  imageUrl?: string | null;
  availability?: Availability;
};
