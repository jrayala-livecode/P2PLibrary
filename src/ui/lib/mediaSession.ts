import type { TrackItem } from "./items";

export type MediaHandlers = {
  play: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
};

export function installMediaHandlers(h: MediaHandlers) {
  if (!("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;
  ms.setActionHandler("play", h.play);
  ms.setActionHandler("pause", h.pause);
  ms.setActionHandler("nexttrack", h.next);
  ms.setActionHandler("previoustrack", h.prev);
  ms.setActionHandler("seekto", (e) => {
    if (e.seekTime != null) h.seek(e.seekTime);
  });
}

export function announceTrack(track: TrackItem | null) {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = track
    ? new MediaMetadata({
        title: track.title,
        artist: track.artistName,
        album: track.albumTitle ?? "",
        artwork: track.coverUrl ? [{ src: track.coverUrl }] : [],
      })
    : null;
}
