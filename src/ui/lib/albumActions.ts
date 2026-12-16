import { api, BUSY_TEXT, isBusy } from "./api";
import { cached } from "./cache.svelte";
import { downloads } from "./downloads.svelte";
import type { AlbumDetail, AlbumItem, ArtistItem, TrackItem } from "./items";
import type { Page } from "./pageLoader";
import { playback } from "./playback.svelte";
import { formatRoute, type AlbumSource } from "./routes";
import { toast } from "./toast.svelte";

/** Library albums open merged with their owned files; catalog albums open as the release group. */
export function albumHref(album: AlbumItem): string {
  return formatRoute({
    name: "album",
    id: album.key,
    source: album.kind === "release-group" ? "release-group" : "library",
  });
}

/**
 * Releases and library albums share one endpoint that merges the tracklist with the owned
 * files; `ownedOnly` asks for the quick answer that needs no MusicBrainz.
 */
export function albumDetailUrl(id: string, source: AlbumSource, ownedOnly = false) {
  const key = encodeURIComponent(id);
  if (source === "release-group") return `/api/releases/${key}?kind=release-group`;
  return `/api/library/albums/${key}${ownedOnly ? "?owned=1" : ""}`;
}

/** The songs Play starts: the owned ones, or the whole album when none is owned yet. */
export function playableTracks(tracks: TrackItem[]): TrackItem[] {
  const owned = tracks.filter((t) => downloads.stateOf(t).availability === "owned");
  return owned.length ? owned : tracks;
}

export async function playAlbum(album: AlbumItem) {
  try {
    const source = album.kind === "release-group" ? "release-group" : "library";
    const detail = await cached<AlbumDetail>(albumDetailUrl(album.key, source));
    playback.playTracks(playableTracks(detail.tracks));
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
