/** Longest single wait; a server asking for more is treated as down for this request. */
export const MAX_RETRY_WAIT_MS = 5000;
const BACKOFF_STEP_MS = 1000;

/** Seconds from a `Retry-After` header: a number of seconds or an HTTP date. */
export function parseRetryAfter(header: string | null | undefined, now = Date.now()): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - now) / 1000));
}

/** Statuses that mean "try again", as opposed to "this request is wrong". */
export const isRetryableStatus = (status: number) => status === 429 || status >= 500;

/**
 * Wait before retry number `attempt` (1 = first retry): a growing step, never shorter than
 * the server asked for. `null` means the server asked for longer than is worth waiting.
 */
export function retryDelayMs(
  attempt: number,
  retryAfterSec: number | null,
  jitter: () => number = Math.random,
): number | null {
  const asked = (retryAfterSec ?? 0) * 1000;
  if (asked > MAX_RETRY_WAIT_MS) return null;
  const backoff = Math.min(MAX_RETRY_WAIT_MS, BACKOFF_STEP_MS * attempt);
  return Math.round(Math.max(asked, backoff) + jitter() * 250);
}
