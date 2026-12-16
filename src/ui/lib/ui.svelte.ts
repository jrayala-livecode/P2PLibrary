import type { TrackItem } from "./items";

/** Overlay state shared by the shell and the pages. */
export const ui = $state({
  queueOpen: false,
  nowPlayingOpen: false,
  /** Songs the playlist picker is open for. */
  playlistFor: null as TrackItem[] | null,
});
