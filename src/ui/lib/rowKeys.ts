/** Row a list keystroke moves to, or `null` when the key is not a list key. */
export function rowKeyTarget(key: string, from: number, total: number): number | null {
  const PAGE = 10;
  const moves: Record<string, number> = {
    ArrowDown: from + 1,
    ArrowUp: from - 1,
    PageDown: from + PAGE,
    PageUp: from - PAGE,
    Home: 0,
    End: total - 1,
  };
  if (!(key in moves) || total <= 0) return null;
  return Math.max(0, Math.min(total - 1, moves[key]));
}

/** Focuses a row once it is in the DOM; a virtual list may need a few frames to mount it. */
export function focusRow(host: HTMLElement, row: number, tries = 12) {
  const el = host.querySelector<HTMLElement>(`[data-row="${row}"]`);
  if (el) el.focus({ preventScroll: true });
  else if (tries > 0) requestAnimationFrame(() => focusRow(host, row, tries - 1));
}
