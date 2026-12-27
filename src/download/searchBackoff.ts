/** Delay before the next Soulseek search after a miss, by how many misses so far. */
const STEPS_MS = [
  30_000, // 30s
  60_000, // 1m
  2 * 60_000,
  5 * 60_000,
  15 * 60_000,
  30 * 60_000, // then stay here
] as const;

export function searchBackoffMs(searchCount: number): number {
  const i = Math.max(0, Math.floor(searchCount));
  return STEPS_MS[Math.min(i, STEPS_MS.length - 1)];
}

/** SQLite UTC datetime string `now + ms`. */
export function nextSearchAtSql(fromMs: number, delayMs: number): string {
  const d = new Date(fromMs + delayMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  );
}

/** True when the job may run a search (null/empty = immediately). */
export function isSearchDue(nextSearchAt: string | null | undefined, nowMs = Date.now()): boolean {
  if (!nextSearchAt) return true;
  const t = Date.parse(nextSearchAt.includes("T") ? nextSearchAt : `${nextSearchAt.replace(" ", "T")}Z`);
  if (!Number.isFinite(t)) return true;
  return t <= nowMs;
}
