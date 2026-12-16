import type { TrackItem } from "./items";
import * as logic from "./queueLogic";
import type { QueueState } from "./queueLogic";

export type QueueItem = { uid: number; track: TrackItem };

const STORE_KEY = "p2p.queue";
const MAX_STORED = 500;

let nextUid = 1;
const wrap = (track: TrackItem): QueueItem => ({ uid: nextUid++, track });

function load(): QueueState<QueueItem> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as {
      tracks: TrackItem[];
      index: number;
      repeat: logic.Repeat;
    } | null;
    if (!raw || !Array.isArray(raw.tracks) || raw.tracks.length === 0) return logic.emptyQueue();
    return {
      ...logic.emptyQueue<QueueItem>(),
      items: raw.tracks.map(wrap),
      index: Math.max(0, Math.min(raw.index, raw.tracks.length - 1)),
      repeat: raw.repeat ?? "off",
    };
  } catch {
    return logic.emptyQueue();
  }
}

let state = $state.raw<QueueState<QueueItem>>(load());

function commit(next: QueueState<QueueItem>) {
  state = next;
  const from = Math.max(0, next.index - 50);
  const tracks = next.items.slice(from, from + MAX_STORED).map((i) => i.track);
  try {
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({ tracks, index: next.index - from, repeat: next.repeat }),
    );
  } catch {
    /* storage full or blocked: the queue still works for this session */
  }
}

/** The play queue. It only orders tracks; `playback` decides when to load one. */
export const queue = {
  get items() {
    return state.items;
  },
  get index() {
    return state.index;
  },
  get current(): QueueItem | null {
    return logic.currentItem(state);
  },
  get repeat() {
    return state.repeat;
  },
  get shuffle() {
    return state.shuffle;
  },
  get hasNext() {
    return logic.nextIndex(state) != null;
  },
  get hasPrev() {
    return logic.prevIndex(state) != null;
  },
  nextIndex: (auto = false) => logic.nextIndex(state, auto),
  prevIndex: () => logic.prevIndex(state),
  set(tracks: TrackItem[], start = 0, opts: { shuffle?: boolean } = {}) {
    commit(logic.setQueue(state, tracks.map(wrap), start, opts));
  },
  jump: (index: number) => commit(logic.jumpTo(state, index)),
  playNext: (track: TrackItem) => commit(logic.playNext(state, wrap(track))),
  add: (tracks: TrackItem[]) => commit(logic.addToQueue(state, tracks.map(wrap))),
  remove: (index: number) => commit(logic.removeAt(state, index)),
  move: (from: number, to: number) => commit(logic.moveItem(state, from, to)),
  toggleShuffle: () => commit(logic.toggleShuffle(state)),
  cycleRepeat: () => commit(logic.cycleRepeat(state)),
  clearUpcoming: () => commit(logic.clearUpcoming(state)),
};
