import { api, BUSY_TEXT, isBusy } from "./api";
import { downloads } from "./downloads.svelte";
import type { TrackItem } from "./items";
import type { MenuItem } from "./menu.svelte";
import { playback } from "./playback.svelte";
import { router } from "./router.svelte";
import { toast } from "./toast.svelte";
import { ui } from "./ui.svelte";

export async function downloadTrack(
  track: Pick<TrackItem, "recordingMbid" | "releaseMbid" | "title">,
) {
  try {
    await api("/api/download", {
      method: "POST",
      body: JSON.stringify({ recordingMbid: track.recordingMbid, releaseMbid: track.releaseMbid }),
    });
    downloads.poke();
    toast(`Downloading "${track.title}"`);
  } catch (err) {
    toast(isBusy(err) ? BUSY_TEXT : `Could not queue "${track.title}"`, "error");
  }
}

export async function downloadRelease(releaseMbid: string, kind?: "release" | "release-group") {
  try {
    const res = await api<{ queued: number }>("/api/download/release", {
      method: "POST",
      body: JSON.stringify({ releaseMbid, kind }),
    });
    downloads.poke();
    toast(res.queued ? `Queued ${res.queued} tracks` : "Nothing left to download");
  } catch (err) {
    toast(isBusy(err) ? BUSY_TEXT : "Could not queue the album", "error");
  }
}

/** The three-dot menu of a track row; `extra` items are appended by the page. */
export function trackMenu(track: TrackItem, extra: MenuItem[] = []): MenuItem[] {
  const items: MenuItem[] = [
    {
      label: "Play next",
      icon: "playNext",
      testid: "menu-play-next",
      run: () => {
        playback.playNext(track);
        toast("Playing next");
      },
    },
    {
      label: "Add to queue",
      icon: "queue",
      testid: "menu-add-queue",
      run: () => {
        playback.addToQueue([track]);
        toast("Added to queue");
      },
    },
    {
      label: "Add to playlist",
      icon: "playlistAdd",
      testid: "menu-add-playlist",
      run: () => (ui.playlistFor = [track]),
    },
  ];
  if (track.artistMbid) {
    const id = track.artistMbid;
    items.push({
      label: "Go to artist",
      icon: "person",
      run: () => router.navigate({ name: "artist", id }),
    });
  }
  if (track.releaseMbid) {
    const id = track.releaseMbid;
    items.push({
      label: "Go to album",
      icon: "album",
      run: () => router.navigate({ name: "album", id, source: "release" }),
    });
  }
  if (downloads.stateOf(track).availability === "missing") {
    items.push({
      label: "Download",
      icon: "download",
      testid: "menu-download",
      run: () => void downloadTrack(track),
    });
  }
  return [...items, ...extra];
}
