import { api } from "./api";

const TTL_MS = 60_000;

let epoch = $state(0);
const entries = new Map<string, { at: number; promise: Promise<unknown> }>();
const droppers = new Set<(prefix: string) => void>();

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

export function onInvalidate(drop: (prefix: string) => void) {
  droppers.add(drop);
}

/** Drops everything cached under a URL prefix and wakes the views that read it. */
export function invalidate(...prefixes: string[]) {
  for (const prefix of prefixes) {
    for (const url of [...entries.keys()]) if (url.startsWith(prefix)) entries.delete(url);
    for (const drop of droppers) drop(prefix);
  }
  epoch += 1;
}
