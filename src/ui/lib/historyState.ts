/** What every browser history entry carries in `history.state`. */
export type Entry = { key: string; idx: number };

let counter = 0;

export function newKey(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}`;
}

export function readEntry(state: unknown): Entry | null {
  const s = state as Partial<Entry> | null;
  if (!s || typeof s.key !== "string" || typeof s.idx !== "number") return null;
  return { key: s.key, idx: s.idx };
}

/** The entry created by a push from `cur`; everything after `cur` is discarded by the browser. */
export function pushedEntry(cur: Entry, key = newKey()): Entry {
  return { key, idx: cur.idx + 1 };
}

/** Highest reachable index after moving to `entry` by `kind`. */
export function nextMax(kind: "push" | "pop", entry: Entry, max: number): number {
  return kind === "push" ? entry.idx : Math.max(max, entry.idx);
}

export const canGoBack = (entry: Entry) => entry.idx > 0;
export const canGoForward = (entry: Entry, max: number) => entry.idx < max;
