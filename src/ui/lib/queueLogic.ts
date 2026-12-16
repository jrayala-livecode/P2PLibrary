export type Repeat = "off" | "all" | "one";
export type Rng = () => number;

export type QueueState<T> = {
  items: T[];
  /** Position of the current item, or -1 when the queue is empty. */
  index: number;
  repeat: Repeat;
  shuffle: boolean;
  /** Order before shuffling, kept so that turning shuffle off restores it. */
  original: T[] | null;
};

export const emptyQueue = <T>(): QueueState<T> => ({
  items: [],
  index: -1,
  repeat: "off",
  shuffle: false,
  original: null,
});

export function shuffled<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const currentItem = <T>(s: QueueState<T>): T | null => s.items[s.index] ?? null;

/** Replaces the queue. With shuffle on, `start` plays first and the rest follows in random order. */
export function setQueue<T>(
  s: QueueState<T>,
  items: readonly T[],
  start = 0,
  opts: { shuffle?: boolean; rng?: Rng } = {},
): QueueState<T> {
  const shuffle = opts.shuffle ?? s.shuffle;
  if (items.length === 0) return { ...emptyQueue<T>(), repeat: s.repeat, shuffle };
  const at = Math.max(0, Math.min(start, items.length - 1));
  if (!shuffle) return { ...s, items: [...items], index: at, shuffle, original: null };
  const rest = items.filter((_, i) => i !== at);
  return {
    ...s,
    items: [items[at], ...shuffled(rest, opts.rng)],
    index: 0,
    shuffle,
    original: [...items],
  };
}

/** Where playback goes next; `auto` is the end of a track rather than a button press. */
export function nextIndex<T>(s: QueueState<T>, auto = false): number | null {
  if (s.items.length === 0) return null;
  if (auto && s.repeat === "one") return s.index;
  if (s.index + 1 < s.items.length) return s.index + 1;
  return s.repeat === "all" ? 0 : null;
}

export function prevIndex<T>(s: QueueState<T>): number | null {
  if (s.items.length === 0) return null;
  if (s.index > 0) return s.index - 1;
  return s.repeat === "all" ? s.items.length - 1 : null;
}

export function jumpTo<T>(s: QueueState<T>, index: number): QueueState<T> {
  return index >= 0 && index < s.items.length ? { ...s, index } : s;
}

export function playNext<T>(s: QueueState<T>, item: T): QueueState<T> {
  const items = [...s.items];
  items.splice(s.index + 1, 0, item);
  return { ...s, items, original: s.original ? [...s.original, item] : null };
}

export function addToQueue<T>(s: QueueState<T>, added: readonly T[]): QueueState<T> {
  return {
    ...s,
    items: [...s.items, ...added],
    original: s.original ? [...s.original, ...added] : null,
  };
}

/** Removing the current item leaves the index on the item that followed it. */
export function removeAt<T>(s: QueueState<T>, index: number): QueueState<T> {
  if (index < 0 || index >= s.items.length) return s;
  const gone = s.items[index];
  const items = s.items.filter((_, i) => i !== index);
  let at = index < s.index ? s.index - 1 : s.index;
  at = items.length === 0 ? -1 : Math.min(at, items.length - 1);
  return {
    ...s,
    items,
    index: at,
    original: s.original ? s.original.filter((x) => x !== gone) : null,
  };
}

export function moveItem<T>(s: QueueState<T>, from: number, to: number): QueueState<T> {
  const n = s.items.length;
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return s;
  const current = currentItem(s);
  const items = [...s.items];
  const [moved] = items.splice(from, 1);
  items.splice(to, 0, moved);
  return { ...s, items, index: current == null ? -1 : items.indexOf(current) };
}

/** Shuffles only what is still to come; the current item keeps playing. */
export function toggleShuffle<T>(s: QueueState<T>, rng: Rng = Math.random): QueueState<T> {
  if (!s.shuffle) {
    const played = s.items.slice(0, s.index + 1);
    const upcoming = s.items.slice(s.index + 1);
    return {
      ...s,
      shuffle: true,
      items: [...played, ...shuffled(upcoming, rng)],
      original: [...s.items],
    };
  }
  const current = currentItem(s);
  const items = s.original ?? s.items;
  return {
    ...s,
    shuffle: false,
    items,
    index: current == null ? -1 : items.indexOf(current),
    original: null,
  };
}

export function cycleRepeat<T>(s: QueueState<T>): QueueState<T> {
  const order: Repeat[] = ["off", "all", "one"];
  return { ...s, repeat: order[(order.indexOf(s.repeat) + 1) % order.length] };
}

export function clearUpcoming<T>(s: QueueState<T>): QueueState<T> {
  const items = s.items.slice(0, s.index + 1);
  return { ...s, items, original: s.original ? items : null };
}
