<script lang="ts">
  import type { Snippet } from "svelte";
  import { Virtualizer } from "virtua/svelte";
  import { isBusy } from "../lib/api";
  import type { TrackItem } from "../lib/items";
  import type { MenuItem } from "../lib/menu.svelte";
  import type { PagedSource } from "../lib/pagedSource.svelte";
  import { playback } from "../lib/playback.svelte";
  import { focusRow, rowKeyTarget } from "../lib/rowKeys";
  import { pane } from "../lib/scroll.svelte";
  import { listSelection } from "../lib/selection.svelte";
  import { watchStartMargin } from "../lib/startMargin";
  import LoadError from "./LoadError.svelte";
  import SkeletonRow from "./SkeletonRow.svelte";
  import TrackRow from "./TrackRow.svelte";

  const ROW_PX = 56;
  /** How many loaded rows after the clicked one are put in the queue. */
  const QUEUE_WINDOW = 100;

  let {
    source,
    label,
    showAlbum = true,
    extraMenu,
    onMove,
    empty,
  }: {
    source: PagedSource<TrackItem>;
    label: string;
    showAlbum?: boolean;
    extraMenu?: (track: TrackItem, index: number) => MenuItem[];
    /** When set, rows can be dragged to a new position. */
    onMove?: (from: number, to: number) => void;
    empty?: Snippet;
  } = $props();

  let host = $state<HTMLElement>();
  let list = $state<ReturnType<typeof Virtualizer>>();
  let margin = $state(0);
  let focused = $state(0);
  let dragFrom = $state<number | null>(null);
  let dragOver = $state<number | null>(null);

  const total = $derived(source.total);
  const select = listSelection((i) => source.get(i));
  const indexes = $derived(Array.from({ length: total ?? 0 }, (_, i) => i));

  $effect(() => {
    if (!host || !pane.el) return;
    return watchStartMargin(host, pane.el, (px) => (margin = px));
  });

  function onKey(e: KeyboardEvent) {
    const from = Number((e.target as HTMLElement).dataset.row);
    if (Number.isNaN(from) || !host) return;
    const next = rowKeyTarget(e.key, from, total ?? 0);
    if (next == null) return;
    e.preventDefault();
    focused = next;
    list?.scrollToIndex(next, { align: "nearest" });
    focusRow(host, next);
  }

  function drop(to: number) {
    if (dragFrom != null && dragFrom !== to) onMove?.(dragFrom, to);
    dragFrom = dragOver = null;
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_interactive_supports_focus -->
<div
  class="list"
  role="grid"
  aria-label={label}
  aria-rowcount={total ?? 0}
  aria-busy={total == null}
  aria-multiselectable="true"
  data-testid="track-list"
  data-total={total ?? ""}
  bind:this={host}
  onkeydown={onKey}
>
  {#if total == null}
    {#if source.error}
      <div role="row">
        <div role="gridcell">
          <LoadError busy={isBusy(source.error)} what="songs" inline onRetry={() => source.retry()} />
        </div>
      </div>
    {:else}
      {#each { length: 8 } as _}<SkeletonRow />{/each}
    {/if}
  {:else if total === 0}
    <div role="row"><div role="gridcell" class="note">{@render empty?.()}</div></div>
  {:else if pane.el}
    <Virtualizer
      bind:this={list}
      data={indexes}
      getKey={(i) => i}
      scrollRef={pane.el}
      startMargin={margin}
      itemSize={ROW_PX}
      itemProps={() => ({ role: "presentation" })}
    >
      {#snippet children(i)}
        {@const track = source.get(i)}
        {#if track}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class="slot"
            class:over={dragOver === i && dragFrom !== i}
            role="presentation"
            draggable={onMove ? "true" : undefined}
            ondragstart={onMove ? () => (dragFrom = i) : undefined}
            ondragover={onMove
              ? (e) => {
                  e.preventDefault();
                  dragOver = i;
                }
              : undefined}
            ondrop={onMove ? () => drop(i) : undefined}
            ondragend={onMove ? () => (dragFrom = dragOver = null) : undefined}
          >
            <TrackRow
              {track}
              row={i}
              {showAlbum}
              tabindex={i === focused ? 0 : -1}
              extraMenu={extraMenu?.(track, i)}
              onPlay={() => playback.playTracks(source.window(i, QUEUE_WINDOW))}
              onSelect={(mode) => select(mode, i)}
              onFocus={() => (focused = i)}
            />
          </div>
        {:else}
          <SkeletonRow />
        {/if}
      {/snippet}
    </Virtualizer>
  {/if}
</div>

<style>
  .slot.over {
    box-shadow: inset 0 2px 0 #fff;
  }
  .note {
    padding: var(--space-5) 0;
    color: var(--muted);
  }
</style>
