import { basename } from "node:path";
import type { Candidate } from "./ranker.js";

export type SlskdDownload = {
  id: string;
  username: string;
  filename: string;
  state: string;
  percentComplete: number;
  size: number;
};

export interface SlskdClient {
  health(): Promise<boolean>;
  hasShares(): Promise<boolean>;
  search(query: string): Promise<{ id: string; candidates: Candidate[] }>;
  download(username: string, filename: string, size: number): Promise<void>;
  listDownloads(): Promise<SlskdDownload[]>;
  cancel(username: string, id: string): Promise<void>;
}

export type SearchTiming = {
  pollMs: number;
  /** Longest wait for slskd to end a search before taking whatever it has. */
  deadlineMs: number;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
};

const DEFAULT_TIMING: SearchTiming = {
  pollMs: 1500,
  deadlineMs: 45_000,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  now: Date.now,
};

type SearchResponse = {
  username: string;
  uploadSpeed?: number;
  hasFreeUploadSlot?: boolean;
  queueLength?: number;
  files?: Array<{ filename: string; size: number; bitRate?: number; length?: number; code?: string }>;
};

function candidatesOf(responses: SearchResponse[]): Candidate[] {
  return responses.flatMap((r) =>
    (r.files ?? []).map((f) => ({
      username: r.username,
      filename: f.filename,
      size: f.size,
      bitrate: f.bitRate ?? null,
      length: f.length ?? null,
      code: f.code ?? null,
      speed: r.uploadSpeed ?? null,
      freeSlot: r.hasFreeUploadSlot ?? null,
      queueLength: r.queueLength ?? null,
    })),
  );
}

export class HttpSlskdClient implements SlskdClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly fetchFn: typeof fetch = fetch,
    timing: Partial<SearchTiming> = {},
  ) {
    this.timing = { ...DEFAULT_TIMING, ...timing };
  }

  private readonly timing: SearchTiming;

  private headers(): HeadersInit {
    return {
      "X-API-Key": this.apiKey,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
  }

  private url(path: string) {
    return `${this.baseUrl.replace(/\/$/, "")}${path}`;
  }

  async health(): Promise<boolean> {
    try {
      const res = await this.fetchFn(this.url("/health"));
      return res.ok;
    } catch {
      return false;
    }
  }

  async hasShares(): Promise<boolean> {
    try {
      const res = await this.fetchFn(this.url("/api/v0/shares"), { headers: this.headers() });
      if (!res.ok) return false;
      const json = (await res.json()) as unknown;
      return Array.isArray(json) ? json.length > 0 : Boolean(json);
    } catch {
      return false;
    }
  }

  /**
   * slskd lists a search's responses only once the search has ended, which takes 15-30 s,
   * so this waits for the end instead of reading an empty list early.
   */
  async search(query: string): Promise<{ id: string; candidates: Candidate[] }> {
    const start = await this.fetchFn(this.url("/api/v0/searches"), {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ searchText: query }),
    });
    if (!start.ok) throw new Error(`slskd search failed: ${start.status}`);
    const { id } = (await start.json()) as { id: string };

    const deadline = this.timing.now() + this.timing.deadlineMs;
    while (this.timing.now() < deadline) {
      await this.timing.sleep(this.timing.pollMs);
      const res = await this.fetchFn(this.url(`/api/v0/searches/${id}`), { headers: this.headers() });
      if (res.ok && ((await res.json()) as { isComplete?: boolean }).isComplete) break;
    }
    const res = await this.fetchFn(this.url(`/api/v0/searches/${id}/responses`), {
      headers: this.headers(),
    });
    if (!res.ok) throw new Error(`slskd search results failed: ${res.status}`);
    return { id, candidates: candidatesOf((await res.json()) as SearchResponse[]) };
  }

  async download(username: string, filename: string, size: number): Promise<void> {
    const res = await this.fetchFn(this.url(`/api/v0/transfers/downloads/${encodeURIComponent(username)}`), {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify([{ filename, size }]),
    });
    if (!res.ok && res.status !== 201) {
      const text = await res.text();
      throw new Error(`slskd download failed: ${res.status} ${text}`);
    }
  }

  async listDownloads(): Promise<SlskdDownload[]> {
    const res = await this.fetchFn(this.url("/api/v0/transfers/downloads"), {
      headers: this.headers(),
    });
    if (!res.ok) return [];
    const groups = (await res.json()) as Array<{
      username: string;
      directories?: Array<{
        files?: Array<{
          id: string;
          filename: string;
          state: string;
          percentComplete?: number;
          size: number;
        }>;
      }>;
      files?: Array<{
        id: string;
        filename: string;
        state: string;
        percentComplete?: number;
        size: number;
      }>;
    }>;
    const out: SlskdDownload[] = [];
    for (const g of groups) {
      const files = [
        ...(g.files ?? []),
        ...((g.directories ?? []).flatMap((d) => d.files ?? [])),
      ];
      for (const f of files) {
        out.push({
          id: f.id,
          username: g.username,
          filename: f.filename,
          state: f.state,
          percentComplete: f.percentComplete ?? 0,
          size: f.size,
        });
      }
    }
    return out;
  }

  async cancel(username: string, id: string): Promise<void> {
    await this.fetchFn(
      this.url(`/api/v0/transfers/downloads/${encodeURIComponent(username)}/${encodeURIComponent(id)}`),
      { method: "DELETE", headers: this.headers() },
    );
  }
}

export class FakeSlskdClient implements SlskdClient {
  public enqueued: Array<{ username: string; filename: string; size: number }> = [];
  public searches = 0;
  public lastQueries: string[] = [];
  constructor(
    private readonly candidates: Candidate[] | ((query: string) => Candidate[]) = [],
    private readonly completedPath?: string,
  ) {}

  async health() {
    return true;
  }
  async hasShares() {
    return true;
  }
  async search(query: string) {
    this.searches += 1;
    this.lastQueries.push(query);
    const list = typeof this.candidates === "function" ? this.candidates(query) : this.candidates;
    return { id: `search-${this.searches}`, candidates: list };
  }
  async download(username: string, filename: string, size: number) {
    this.enqueued.push({ username, filename, size });
  }
  async listDownloads() {
    return this.enqueued.map((e, i) => ({
      id: `dl-${i}`,
      username: e.username,
      filename: e.filename,
      state: "Completed",
      percentComplete: 100,
      size: e.size,
    }));
  }
  async cancel() {}
  getCompletedLocalName() {
    const list = typeof this.candidates === "function" ? this.candidates("") : this.candidates;
    return this.completedPath ?? basename(list[0]?.filename ?? "track.flac");
  }
}
