<script lang="ts">
  import type { TrackItem } from "../lib/items";
  import type { MenuItem } from "../lib/menu.svelte";
  import { playback } from "../lib/playback.svelte";
  import { focusRow, rowKeyTarget } from "../lib/rowKeys";
  import TrackRow from "./TrackRow.svelte";

  let {
    tracks,
    label,
    numbered = false,
    showAlbum = false,
    limit,
    extraMenu,
  }: {
    tracks: TrackItem[];
    label: string;
    numbered?: boolean;
    showAlbum?: boolean;
    /** Show only the first rows; playing still queues the whole list. */
    limit?: number;
    extraMenu?: (track: TrackItem, index: number) => MenuItem[];
  } = $props();

  let host: HTMLElement;
  let focused = $state(0);
  const shown = $derived(limit ? tracks.slice(0, limit) : tracks);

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
      onPlay={() => playback.playTracks(tracks, i)}
      onFocus={() => (focused = i)}
    />
  {/each}
</div>
