import { api, BUSY_TEXT, isBusy } from "./api";
import { cached } from "./cache.svelte";
import type { AlbumDetail, AlbumItem, ArtistItem, TrackItem } from "./items";
import type { Page } from "./pageLoader";
import { playback } from "./playback.svelte";
import { formatRoute } from "./routes";
import { toast } from "./toast.svelte";

/** Library albums open the owned-tracks view; catalog albums open the full release. */
export function albumHref(album: AlbumItem): string {
  return formatRoute({
    name: "album",
    id: album.key,
    source: album.kind === "release-group" ? "release-group" : "library",
  });
}

export function albumDetailUrl(id: string, source: "release" | "release-group" | "library") {
  if (source === "library") return `/api/library/albums/${encodeURIComponent(id)}`;
  const kind = source === "release-group" ? "?kind=release-group" : "";
  return `/api/releases/${encodeURIComponent(id)}${kind}`;
}

export async function playAlbum(album: AlbumItem) {
  try {
    const source = album.kind === "release-group" ? "release-group" : "library";
    const detail = await cached<AlbumDetail>(albumDetailUrl(album.key, source));
    playback.playTracks(detail.tracks);
  } catch (err) {
    toast(isBusy(err) ? BUSY_TEXT : `Could not load "${album.title}"`, "error");
  }
}

/** Artists known only by name (no MBID) lead to the songs filtered by that name. */
export function artistHref(artist: ArtistItem): string {
  return artist.artistMbid
    ? formatRoute({ name: "artist", id: artist.artistMbid })
    : formatRoute({ name: "library", tab: "songs", sort: "artist", q: artist.name });
}

export async function shuffleLibrary() {
  try {
    const page = await api<Page<TrackItem>>("/api/library/tracks?sort=random&limit=100");
    if (page.items.length === 0) return toast("Your library is empty");
    playback.playTracks(page.items);
  } catch {
    toast("Could not load the library", "error");
  }
}
