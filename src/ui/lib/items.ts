export type {
  AlbumAvailability,
  AlbumItem,
  ArtistItem,
  Availability,
  TrackItem,
} from "../../catalog/items";
export type { DownloadItem } from "../../catalog/libraryItems";
export type { PlaylistSummary } from "../../catalog/playlistItems";
import type { AlbumItem, TrackItem } from "../../catalog/items";

/** `/api/releases/:mbid` and `/api/library/albums/:key`. */
export type AlbumDetail = Omit<AlbumItem, "primaryType"> & {
  releaseMbid: string | null;
  releaseGroupMbid: string | null;
  tracks: TrackItem[];
};
