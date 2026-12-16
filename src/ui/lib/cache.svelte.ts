import { api } from "./api";

const TTL_MS = 60_000;

let epoch = $state(0);
const entries = new Map<string, { at: number; promise: Promise<unknown> }>();
const reloaders = new Set<(prefix: string) => void>();

/** Read inside an effect or derived to re-run it after an invalidation. */
export const cacheEpoch = () => epoch;

/** GET with a short-lived cache, so Back shows the previous page at once. */
export function cached<T>(url: string): Promise<T> {
  const hit = entries.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise as Promise<T>;
  const promise = api<T>(url);
  entries.set(url, { at: Date.now(), promise });
  promise.catch(() => entries.delete(url));
  return promise;
}

/** Registers a store that refreshes its own data when a URL prefix is invalidated. */
export function onInvalidate(reload: (prefix: string) => void) {
  reloaders.add(reload);
}

/**
 * Marks everything under a URL prefix as out of date. Views keep what they show and
 * swap in the fresh data when it arrives, so nothing collapses or jumps.
 */
export function invalidate(...prefixes: string[]) {
  for (const prefix of prefixes) {
    for (const url of [...entries.keys()]) if (url.startsWith(prefix)) entries.delete(url);
    for (const reload of reloaders) reload(prefix);
  }
  epoch += 1;
}
