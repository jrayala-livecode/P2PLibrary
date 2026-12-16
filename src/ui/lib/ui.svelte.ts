import type { TrackItem } from "./items";

/** Overlay state shared by the shell and the pages. */
export const ui = $state({
  queueOpen: false,
  nowPlayingOpen: false,
  playlistFor: null as TrackItem | null,
});
