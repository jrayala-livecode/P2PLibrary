/** Selected items by id, in the order they were picked. */
export type Selection<T> = ReadonlyMap<string, T>;

export function toggled<T>(sel: Selection<T>, id: string, item: T): Selection<T> {
  const next = new Map(sel);
  if (!next.delete(id)) next.set(id, item);
  return next;
}

/** Adds every item; ones already selected keep their place. */
export function withAll<T>(sel: Selection<T>, items: Array<[id: string, item: T]>): Selection<T> {
  const next = new Map(sel);
  for (const [id, item] of items) if (!next.has(id)) next.set(id, item);
  return next;
}

/** Inclusive index span of a Shift-click at `to`; without an anchor it is the one row. */
export function rangeBounds(anchor: number | null, to: number): [from: number, to: number] {
  if (anchor == null) return [to, to];
  return anchor <= to ? [anchor, to] : [to, anchor];
}
