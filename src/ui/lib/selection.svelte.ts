import type { TrackItem } from "./items";
import { rangeBounds, toggled, withAll, type Selection } from "./selectionLogic";

let items = $state.raw<Selection<TrackItem>>(new Map());

/** The songs picked for a bulk action; shared by every list on the page. */
export const selection = {
  get count() {
    return items.size;
  },
  /** While anything is selected, a plain click on a row selects instead of playing. */
  get active() {
    return items.size > 0;
  },
  get tracks(): TrackItem[] {
    return [...items.values()];
  },
  has: (track: TrackItem) => items.has(track.recordingMbid),
  toggle(track: TrackItem) {
    items = toggled(items, track.recordingMbid, track);
  },
  addAll(tracks: TrackItem[]) {
    items = withAll(
      items,
      tracks.map((t) => [t.recordingMbid, t]),
    );
  },
  clear() {
    if (items.size) items = new Map();
  },
};

export type SelectMode = "toggle" | "range";

/**
 * Selection behaviour of one list. A toggle marks where a later Shift-click starts from;
 * the range takes the rows that are loaded, which in a virtual list may leave gaps.
 */
export function listSelection(rowAt: (index: number) => TrackItem | undefined) {
  let anchor: number | null = null;
  return (mode: SelectMode, index: number) => {
    const track = rowAt(index);
    if (!track) return;
    if (mode === "toggle" || anchor == null) {
      selection.toggle(track);
      anchor = index;
      return;
    }
    const [from, to] = rangeBounds(anchor, index);
    const span: TrackItem[] = [];
    for (let i = from; i <= to; i++) {
      const row = rowAt(i);
      if (row) span.push(row);
    }
    selection.addAll(span);
  };
}
