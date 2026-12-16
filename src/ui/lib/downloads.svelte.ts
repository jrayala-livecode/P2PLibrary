import { api } from "./api";
import { invalidate } from "./cache.svelte";
import type { Availability, DownloadItem, TrackItem } from "./items";

/** A track's availability with any running download applied. */
export type TrackState = { availability: Availability; progress: number | null };

const FAST_MS = 1500;
const IDLE_MS = 8000;
const POKE_WINDOW_MS = 15_000;
const ACTIVE = new Set(["queued", "searching", "downloading", "validating"]);

let byMbid = $state.raw(new Map<string, DownloadItem>());
let lastJson = "[]";
let pokedAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

async function poll() {
  clearTimeout(timer);
  let active = false;
  try {
    const list = await api<DownloadItem[]>("/api/downloads");
    active = list.some((d) => ACTIVE.has(d.status));
    const json = JSON.stringify(list);
    if (json !== lastJson) {
      lastJson = json;
      const next = new Map(list.map((d) => [d.recordingMbid, d]));
      const finished = list.some(
        (d) => d.status === "ready" && byMbid.get(d.recordingMbid)?.status !== "ready",
      );
      byMbid = next;
      // A finished download changes what the library and the home shelves contain.
      if (finished) invalidate("/api/library", "/api/home");
    }
  } catch {
    /* server unreachable: try again on the next beat */
  }
  const fast = active || Date.now() - pokedAt < POKE_WINDOW_MS;
  timer = setTimeout(poll, fast ? FAST_MS : IDLE_MS);
}

function availabilityOf(d: DownloadItem): Availability {
  if (d.status === "ready") return "owned";
  if (d.status === "failed") return "failed";
  return d.status === "queued" ? "queued" : "downloading";
}

/** Live download state, laid over the availability a list was loaded with. */
export const downloads = {
  start: () => void poll(),
  stop: () => clearTimeout(timer),
  /** Call after queuing something, so its progress shows up promptly. */
  poke() {
    pokedAt = Date.now();
    void poll();
  },
  get active(): DownloadItem[] {
    return [...byMbid.values()].filter((d) => ACTIVE.has(d.status));
  },
  stateOf(track: TrackItem): TrackState {
    const d = byMbid.get(track.recordingMbid);
    if (!d || track.availability === "owned") {
      return { availability: track.availability, progress: track.progress };
    }
    return { availability: availabilityOf(d), progress: d.progress };
  },
};
