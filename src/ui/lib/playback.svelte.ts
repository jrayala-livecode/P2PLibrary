import { api, BUSY_TEXT, isBusy } from "./api";
import { downloads } from "./downloads.svelte";
import type { TrackItem } from "./items";
import { announceTrack, installMediaHandlers } from "./mediaSession";
import { queue } from "./queue.svelte";
import { prefetch, resolveStream, Superseded } from "./resolve";
import { continueRadio } from "./radioFollow";
import { radio } from "./radio.svelte";
import { toast } from "./toast.svelte";

export type PlaybackStatus =
  | "idle"
  | "resolving"
  | "queued"
  | "searching"
  | "downloading"
  | "validating"
  | "ready"
  | "failed";

const VOLUME_KEY = "p2p.volume";
const RESTART_AFTER_SEC = 3;
const MAX_FAILS_IN_A_ROW = 3;

const storedVolume = Number(localStorage.getItem(VOLUME_KEY) ?? "1");

let audio: HTMLAudioElement | null = null;
let status = $state<PlaybackStatus>("idle");
let playing = $state(false);
let position = $state(0);
let duration = $state(0);
let volume = $state(Number.isFinite(storedVolume) ? Math.min(1, Math.max(0, storedVolume)) : 1);
let muted = $state(false);
let error = $state<string | null>(null);
let token = 0;
let failsInARow = 0;

function unload() {
  if (!audio) return;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
}

/** Loads the queue's current item; anything still resolving for an earlier item is abandoned. */
async function load() {
  const mine = ++token;
  const item = queue.current;
  unload();
  position = 0;
  error = null;
  announceTrack(item?.track ?? null);
  if (!item || !audio) {
    status = "idle";
    duration = 0;
    return;
  }
  const { track } = item;
  duration = track.durationSec ?? 0;
  status = "resolving";
  // Auto playlist: a song that is still missing is dropped, not waited on.
  if (radio.following && track.availability !== "owned") {
    void leaveRadio(track.recordingMbid, mine);
    return;
  }
  if (track.availability !== "owned") downloads.poke();
  try {
    const url = await resolveStream(
      track,
      (s) => {
        if (mine === token) status = s;
      },
      () => mine !== token,
    );
    if (mine !== token) return;
    status = "ready";
    failsInARow = 0;
    audio.src = url;
    void audio.play().catch(() => {});
    void api("/api/history", {
      method: "POST",
      body: JSON.stringify({ recordingMbid: track.recordingMbid }),
    }).catch(() => {});
    const upcoming = queue.nextIndex();
    const next = upcoming == null ? null : queue.items[upcoming]?.track;
    if (next && next.availability !== "owned") prefetch(next);
  } catch (err) {
    if (err instanceof Superseded || mine !== token) return;
    status = "failed";
    error = err instanceof Error ? err.message : "Playback failed";
    // A busy MusicBrainz would fail the next missing songs too, so the queue waits here.
    const busy = isBusy(err);
    toast(busy ? BUSY_TEXT : `Could not play "${track.title}"`, "error");
    failsInARow += 1;
    if (!busy && failsInARow < MAX_FAILS_IN_A_ROW) advance(true);
  }
}

function leaveRadio(recordingMbid: string, mine: number) {
  return continueRadio(
    recordingMbid,
    () => mine === token,
    () => void load(),
    () => {
      status = "failed";
      error = "Could not continue the playlist";
    },
    () => {
      status = "idle";
      playing = false;
    },
  );
}

function advance(auto: boolean) {
  const current = queue.current?.track;
  if (radio.following && current) {
    void leaveRadio(current.recordingMbid, token);
    return;
  }
  const next = queue.nextIndex(auto);
  if (next == null) {
    playing = false;
    return;
  }
  queue.jump(next);
  void load();
}

function seek(sec: number) {
  if (!audio || status !== "ready") return;
  audio.currentTime = Math.max(0, Math.min(sec, duration || sec));
  position = audio.currentTime;
}

function toggle() {
  if (!audio || !queue.current) return;
  if (status === "idle" || status === "failed") void load();
  else if (status === "ready") {
    if (audio.paused) void audio.play().catch(() => {});
    else audio.pause();
  }
}

function prev() {
  if (position > RESTART_AFTER_SEC) return seek(0);
  const index = queue.prevIndex();
  if (index == null) return seek(0);
  queue.jump(index);
  void load();
}

function setVolume(value: number) {
  volume = Math.min(1, Math.max(0, value));
  muted = false;
  if (audio) {
    audio.volume = volume;
    audio.muted = false;
  }
  localStorage.setItem(VOLUME_KEY, String(volume));
}

let lastScrobbleAt = 0;

function reportScrobble(pos: number) {
  const track = queue.current?.track;
  if (!track || Date.now() - lastScrobbleAt < 5000) return;
  lastScrobbleAt = Date.now();
  void api("/api/scrobble/progress", {
    method: "POST",
    body: JSON.stringify({
      recordingMbid: track.recordingMbid,
      artist: track.artistName,
      track: track.title,
      album: track.albumTitle,
      durationSec: duration || track.durationSec,
      positionSec: pos,
    }),
  }).catch(() => {});
}

function attach(el: HTMLAudioElement) {
  audio = el;
  el.volume = volume;
  el.addEventListener("timeupdate", () => {
    position = el.currentTime;
    reportScrobble(el.currentTime);
  });
  el.addEventListener("durationchange", () => {
    if (Number.isFinite(el.duration) && el.duration > 0) duration = el.duration;
  });
  el.addEventListener("play", () => (playing = true));
  el.addEventListener("pause", () => (playing = false));
  el.addEventListener("ended", () => advance(true));
  installMediaHandlers({
    play: toggle,
    pause: toggle,
    next: () => advance(false),
    prev,
    seek,
  });
  announceTrack(queue.current?.track ?? null);
}

/** The one audio element and everything that drives it. */
export const playback = {
  get status() {
    return status;
  },
  get playing() {
    return playing;
  },
  get position() {
    return position;
  },
  get duration() {
    return duration;
  },
  get volume() {
    return volume;
  },
  get muted() {
    return muted;
  },
  get error() {
    return error;
  },
  get track(): TrackItem | null {
    return queue.current?.track ?? null;
  },
  /** True for the queue entry that is loaded, whether or not it is paused. */
  isCurrent(track: TrackItem) {
    return status !== "idle" && queue.current?.track.recordingMbid === track.recordingMbid;
  },
  attach,
  toggle,
  seek,
  prev,
  setVolume,
  next: () => advance(false),
  playTracks(tracks: TrackItem[], start = 0, opts: { shuffle?: boolean; radio?: boolean } = {}) {
    if (tracks.length === 0) return;
    failsInARow = 0;
    radio.follow(Boolean(opts.radio));
    queue.set(tracks, start, opts);
    void load();
  },
  playAt(index: number) {
    failsInARow = 0;
    queue.jump(index);
    void load();
  },
  playNext(track: TrackItem) {
    if (!queue.current) return playback.playTracks([track]);
    queue.playNext(track);
  },
  addToQueue(tracks: TrackItem[]) {
    if (!queue.current) return playback.playTracks(tracks);
    queue.add(tracks);
  },
  removeAt(index: number) {
    const wasCurrent = index === queue.index;
    queue.remove(index);
    if (wasCurrent) void load();
  },
  toggleMute() {
    muted = !muted;
    if (audio) audio.muted = muted;
  },
  toggleShuffle: queue.toggleShuffle,
  cycleRepeat: queue.cycleRepeat,
};
