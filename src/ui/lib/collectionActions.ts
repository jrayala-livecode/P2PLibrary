import { api, BUSY_TEXT, isBusy } from "./api";
import { downloads } from "./downloads.svelte";
import { plural } from "./format";
import type { TrackItem } from "./items";
import type { Page } from "./pageLoader";
import { playback } from "./playback.svelte";
import { toast } from "./toast.svelte";
import { ui } from "./ui.svelte";

const PAGE = 200;
const MAX_TRACKS = 2000;

/** Every track of a paged endpoint, for actions that apply to a whole playlist. */
export async function allTracks(url: string): Promise<TrackItem[]> {
  const join = url.includes("?") ? "&" : "?";
  const out: TrackItem[] = [];
  for (let offset = 0; offset < MAX_TRACKS; offset += PAGE) {
    const page = await api<Page<TrackItem>>(`${url}${join}offset=${offset}&limit=${PAGE}`);
    out.push(...page.items);
    if (out.length >= page.total || page.items.length === 0) break;
  }
  return out;
}

export function queueTracks(tracks: TrackItem[]) {
  if (tracks.length === 0) return;
  playback.addToQueue(tracks);
  toast(tracks.length === 1 ? "Added to queue" : `Added ${plural(tracks.length, "song")} to queue`);
}

export function playTracksNext(tracks: TrackItem[]) {
  if (tracks.length === 0) return;
  // Inserted back to front, so they end up after the current song in their own order.
  for (const track of [...tracks].reverse()) playback.playNext(track);
  toast(tracks.length === 1 ? "Playing next" : `Playing ${plural(tracks.length, "song")} next`);
}

/** Opens the playlist picker for these songs. */
export function pickPlaylistFor(tracks: TrackItem[]) {
  if (tracks.length) ui.playlistFor = tracks;
}

export const missingOf = (tracks: TrackItem[]) =>
  tracks.filter((t) => downloads.stateOf(t).availability === "missing");

/** Queues a download for each song that is not owned or already on its way. */
export async function downloadTracks(tracks: TrackItem[]) {
  const wanted = missingOf(tracks);
  if (wanted.length === 0) return toast("Nothing left to download");
  let queued = 0;
  try {
    for (const track of wanted) {
      await api("/api/download", {
        method: "POST",
        body: JSON.stringify({ recordingMbid: track.recordingMbid, releaseMbid: track.releaseMbid }),
      });
      queued += 1;
      downloads.poke();
    }
    toast(`Downloading ${plural(queued, "song")}`);
  } catch (err) {
    const done = queued ? `Queued ${plural(queued, "song")}. ` : "";
    toast(done + (isBusy(err) ? BUSY_TEXT : "The rest could not be queued."), "error");
  }
}
