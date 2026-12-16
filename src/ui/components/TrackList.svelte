<script lang="ts">
  import { downloads } from "../lib/downloads.svelte";
  import type { TrackItem } from "../lib/items";
  import type { MenuItem } from "../lib/menu.svelte";
  import { playback } from "../lib/playback.svelte";
  import { focusRow, rowKeyTarget } from "../lib/rowKeys";
  import { listSelection } from "../lib/selection.svelte";
  import TrackRow from "./TrackRow.svelte";

  let {
    tracks,
    label,
    numbered = false,
    showAlbum = false,
    limit,
    ownedQueue = false,
    extraMenu,
  }: {
    tracks: TrackItem[];
    label: string;
    numbered?: boolean;
    showAlbum?: boolean;
    /** Show only the first rows; playing still queues the whole list. */
    limit?: number;
    /** Playing a row queues only the songs that are in the library, so playback never waits. */
    ownedQueue?: boolean;
    extraMenu?: (track: TrackItem, index: number) => MenuItem[];
  } = $props();

  let host: HTMLElement;
  let focused = $state(0);
  const shown = $derived(limit ? tracks.slice(0, limit) : tracks);
  const select = listSelection((i) => shown[i]);

  const isOwned = (t: TrackItem) => downloads.stateOf(t).availability === "owned";

  function play(i: number) {
    const track = tracks[i];
    if (!ownedQueue) return playback.playTracks(tracks, i);
    // A missing song is fetched and played on its own; the album's owned songs stay a set.
    if (!isOwned(track)) return playback.playTracks([track]);
    const owned = tracks.filter(isOwned);
    playback.playTracks(owned, owned.indexOf(track));
  }

  function onKey(e: KeyboardEvent) {
    const from = Number((e.target as HTMLElement).dataset.row);
    if (Number.isNaN(from)) return;
    const next = rowKeyTarget(e.key, from, shown.length);
    if (next == null) return;
    e.preventDefault();
    focused = next;
    focusRow(host, next);
    host.querySelector(`[data-row="${next}"]`)?.scrollIntoView({ block: "nearest" });
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_interactive_supports_focus -->
<div
  class="list"
  role="grid"
  aria-label={label}
  aria-rowcount={shown.length}
  aria-multiselectable="true"
  bind:this={host}
  onkeydown={onKey}
>
  {#each shown as track, i (track.recordingMbid + ":" + i)}
    <TrackRow
      {track}
      row={i}
      number={numbered ? i + 1 : undefined}
      {showAlbum}
      tabindex={i === focused ? 0 : -1}
      extraMenu={extraMenu?.(track, i)}
      onPlay={() => play(i)}
      onSelect={(mode) => select(mode, i)}
      onFocus={() => (focused = i)}
    />
  {/each}
</div>
