import { api } from "./api";
import { cacheEpoch, onInvalidate } from "./cache.svelte";
import { PageLoader, type Page, type PageLoaderOptions } from "./pageLoader";

/** Reactive view of a paged endpoint: rows render from `get`, and reading a missing row loads it. */
export class PagedSource<T> {
  #version = $state(0);
  #loader: PageLoader<T>;

  constructor(url: string, opts?: PageLoaderOptions) {
    const join = url.includes("?") ? "&" : "?";
    this.#loader = new PageLoader<T>(
      (offset, limit) => api<Page<T>>(`${url}${join}offset=${offset}&limit=${limit}`),
      () => (this.#version += 1),
      opts,
    );
    this.#loader.ensureRange(0, 0);
  }

  /** `null` until the first page arrives. */
  get total(): number | null {
    this.#version;
    return this.#loader.total;
  }

  get error(): string | null {
    this.#version;
    return this.#loader.error;
  }

  get(index: number): T | undefined {
    this.#version;
    const item = this.#loader.get(index);
    if (item === undefined) this.#loader.ensureRange(index, index);
    return item;
  }

  window(start: number, count: number): T[] {
    return this.#loader.window(start, count);
  }
}

const sources = new Map<string, PagedSource<unknown>>();

onInvalidate((prefix) => {
  for (const url of [...sources.keys()]) if (url.startsWith(prefix)) sources.delete(url);
});

/** One source per URL, so going Back finds its rows already loaded. */
export function sourceFor<T>(url: string, opts?: PageLoaderOptions): PagedSource<T> {
  cacheEpoch();
  let source = sources.get(url) as PagedSource<T> | undefined;
  if (!source) {
    source = new PagedSource<T>(url, opts);
    sources.set(url, source as PagedSource<unknown>);
  }
  return source;
}
