import { api } from "./api";
import type { TrackItem } from "./items";

export type ResolveStatus = "resolving" | "queued" | "searching" | "downloading" | "validating";

type PlayResult = { status: string; streamUrl?: string; jobId?: string; error?: string };

const POLL_MS = 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Superseded extends Error {}

/**
 * Asks the server for a stream URL, waiting out a download when the track is not owned.
 * Rejects with `Superseded` once `cancelled()` turns true.
 */
export async function resolveStream(
  track: Pick<TrackItem, "recordingMbid" | "releaseMbid">,
  onStatus: (status: ResolveStatus) => void,
  cancelled: () => boolean,
): Promise<string> {
  let result = await api<PlayResult>("/api/play", {
    method: "POST",
    body: JSON.stringify({ recordingMbid: track.recordingMbid, releaseMbid: track.releaseMbid }),
  });
  for (;;) {
    if (cancelled()) throw new Superseded();
    if (result.status === "ready" && result.streamUrl) return result.streamUrl;
    if (result.status === "failed") throw new Error(result.error ?? "Download failed");
    if (!result.jobId) throw new Error("No download job");
    onStatus(result.status as ResolveStatus);
    await sleep(POLL_MS);
    result = await api<PlayResult>(`/api/jobs/${result.jobId}`);
  }
}

/** Starts the download of a track that is about to be needed. */
export function prefetch(track: Pick<TrackItem, "recordingMbid" | "releaseMbid">) {
  void api("/api/play", {
    method: "POST",
    body: JSON.stringify({ recordingMbid: track.recordingMbid, releaseMbid: track.releaseMbid }),
  }).catch(() => {});
}
