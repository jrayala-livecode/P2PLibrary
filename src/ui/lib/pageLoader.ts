export type Page<T> = { total: number; offset: number; items: T[] };
export type FetchPage<T> = (offset: number, limit: number) => Promise<Page<T>>;

export type PageLoaderOptions = {
  pageSize?: number;
  maxInFlight?: number;
  /** Requests waiting for a slot; older ones are dropped, so a fast scroll loads where it stops. */
  maxPending?: number;
  /** Upper bound on `total`, for remote catalogs that report more rows than they will page. */
  maxTotal?: number;
  retryAfterMs?: number;
  now?: () => number;
};

/** Sparse page map over an offset/limit endpoint. */
export class PageLoader<T> {
  total: number | null = null;
  error: string | null = null;
  readonly pageSize: number;
  private readonly maxInFlight: number;
  private readonly maxPending: number;
  private readonly maxTotal: number;
  private readonly retryAfterMs: number;
  private readonly now: () => number;
  private pages = new Map<number, T[]>();
  private inFlight = new Set<number>();
  private pending: number[] = [];
  private failedAt = new Map<number, number>();
  private stale = new Set<number>();
  private generation = 0;

  constructor(
    private readonly fetchPage: FetchPage<T>,
    private readonly onChange: () => void = () => {},
    opts: PageLoaderOptions = {},
  ) {
    this.pageSize = opts.pageSize ?? 100;
    this.maxInFlight = opts.maxInFlight ?? 3;
    this.maxPending = opts.maxPending ?? 4;
    this.maxTotal = opts.maxTotal ?? Number.POSITIVE_INFINITY;
    this.retryAfterMs = opts.retryAfterMs ?? 5000;
    this.now = opts.now ?? Date.now;
  }

  get inFlightCount() {
    return this.inFlight.size;
  }

  get(index: number): T | undefined {
    const page = Math.floor(index / this.pageSize);
    return this.pages.get(page)?.[index - page * this.pageSize];
  }

  /** Requests every page touching `[start, end]` (inclusive indexes). */
  ensureRange(start: number, end: number) {
    const last = this.total == null ? end : Math.min(end, this.total - 1);
    if (last < start) return;
    const from = Math.floor(Math.max(0, start) / this.pageSize);
    const to = Math.floor(last / this.pageSize);
    for (let page = from; page <= to; page++) this.request(page);
  }

  /** Loaded items from `start`, up to `count`, stopping at the first gap. */
  window(start: number, count: number): T[] {
    const out: T[] = [];
    for (let i = start; i < start + count; i++) {
      const item = this.get(i);
      if (item === undefined) break;
      out.push(item);
    }
    return out;
  }

  /** Fetches every loaded page again; rows keep showing the old data until the new arrives. */
  reload() {
    this.generation += 1;
    this.stale = new Set(this.pages.keys());
    this.pending = [...this.stale].filter((page) => !this.inFlight.has(page));
    this.pump();
  }

  /** Asks again for the pages that failed, without waiting out `retryAfterMs`. */
  retry() {
    const pages = this.failedAt.size ? [...this.failedAt.keys()] : [0];
    this.failedAt.clear();
    this.error = null;
    this.onChange();
    for (const page of pages) this.request(page);
  }

  private request(page: number) {
    if ((this.pages.has(page) && !this.stale.has(page)) || this.inFlight.has(page)) return;
    const failed = this.failedAt.get(page);
    if (failed != null && this.now() - failed < this.retryAfterMs) return;
    this.pending = [page, ...this.pending.filter((p) => p !== page)].slice(0, this.maxPending);
    this.pump();
  }

  private pump() {
    while (this.inFlight.size < this.maxInFlight && this.pending.length > 0) {
      const page = this.pending.shift()!;
      const generation = this.generation;
      this.inFlight.add(page);
      this.fetchPage(page * this.pageSize, this.pageSize)
        .then((res) => {
          this.pages.set(page, res.items);
          // An answer that was already on its way when `reload` ran may predate the change.
          if (generation === this.generation) this.stale.delete(page);
          else this.pending.push(page);
          this.total = Math.min(res.total, this.maxTotal);
          this.failedAt.delete(page);
          this.error = null;
        })
        .catch((err: unknown) => {
          this.failedAt.set(page, this.now());
          this.error = err instanceof Error ? err.message : String(err);
        })
        .finally(() => {
          this.inFlight.delete(page);
          this.onChange();
          this.pump();
        });
    }
  }
}
