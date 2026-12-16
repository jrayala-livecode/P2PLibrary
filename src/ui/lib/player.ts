import { writable } from "svelte/store";
import { api } from "./api";

export type PlayerState = {
  recordingMbid: string | null;
  title: string;
  artist: string;
  artistMbid: string | null;
  coverUrl: string | null;
  status: string;
  streamUrl: string | null;
  jobId: string | null;
  error: string | null;
  queue: string[];
};

export const player = writable<PlayerState>({
  recordingMbid: null,
  title: "",
  artist: "",
  artistMbid: null,
  coverUrl: null,
  status: "idle",
  streamUrl: null,
  jobId: null,
  error: null,
  queue: [],
});

let pollTimer: ReturnType<typeof setInterval> | null = null;

function stopPoll() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

export async function playTrack(opts: {
  recordingMbid: string;
  releaseMbid?: string | null;
  title: string;
  artist: string;
  artistMbid?: string | null;
  coverUrl?: string | null;
  queue?: string[];
}) {
  stopPoll();
  player.set({
    recordingMbid: opts.recordingMbid,
    title: opts.title,
    artist: opts.artist,
    artistMbid: opts.artistMbid ?? null,
    coverUrl: opts.coverUrl ?? null,
    status: "resolving",
    streamUrl: null,
    jobId: null,
    error: null,
    queue: opts.queue ?? [],
  });

  const result = await api<{
    status: string;
    streamUrl?: string;
    jobId?: string;
    error?: string;
  }>("/api/play", {
    method: "POST",
    body: JSON.stringify({
      recordingMbid: opts.recordingMbid,
      releaseMbid: opts.releaseMbid,
    }),
  });

  if (result.status === "ready" && result.streamUrl) {
    player.update((p) => ({
      ...p,
      status: "ready",
      streamUrl: result.streamUrl!,
      jobId: result.jobId ?? null,
    }));
    return;
  }

  if (result.status === "failed") {
    player.update((p) => ({
      ...p,
      status: "failed",
      error: result.error ?? "failed",
    }));
    return;
  }

  player.update((p) => ({
    ...p,
    status: result.status,
    jobId: result.jobId ?? null,
    streamUrl: result.streamUrl ?? null,
  }));

  if (result.jobId) {
    pollTimer = setInterval(async () => {
      const job = await api<{
        status: string;
        streamUrl?: string;
        error?: string;
      }>(`/api/jobs/${result.jobId}`);
      if (job.status === "ready" && job.streamUrl) {
        stopPoll();
        player.update((p) => ({
          ...p,
          status: "ready",
          streamUrl: job.streamUrl!,
          error: null,
        }));
      } else if (job.status === "failed") {
        stopPoll();
        player.update((p) => ({
          ...p,
          status: "failed",
          error: job.error ?? "failed",
        }));
      } else {
        player.update((p) => ({ ...p, status: job.status }));
      }
    }, 1500);
  }
}
