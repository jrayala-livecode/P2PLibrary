<script lang="ts">
  import {
    downloadTracks,
    missingOf,
    pickPlaylistFor,
    playTracksNext,
    queueTracks,
  } from "../lib/collectionActions";
  import { plural } from "../lib/format";
  import type { TrackItem } from "../lib/items";
  import { selection } from "../lib/selection.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  const missing = $derived(missingOf(selection.tracks).length);

  /** Bulk actions end the selection, the way they do in a file manager. */
  function run(action: (tracks: TrackItem[]) => unknown) {
    const tracks = selection.tracks;
    selection.clear();
    void action(tracks);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") selection.clear();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="bar" role="toolbar" aria-label="Selected songs" data-testid="selection-bar">
  <IconButton icon="close" label="Clear selection" data-testid="selection-clear" onclick={selection.clear} />
  <span class="count" aria-live="polite" data-testid="selection-count">
    {plural(selection.count, "song")} selected
  </span>
  <div class="actions">
    <button type="button" class="btn btn-ghost" data-testid="selection-play-next" onclick={() => run(playTracksNext)}>
      <Icon name="playNext" size={20} /><span>Play next</span>
    </button>
    <button type="button" class="btn btn-ghost" data-testid="selection-add-queue" onclick={() => run(queueTracks)}>
      <Icon name="queue" size={20} /><span>Add to queue</span>
    </button>
    <button type="button" class="btn btn-primary" data-testid="selection-add-playlist" onclick={() => run(pickPlaylistFor)}>
      <Icon name="playlistAdd" size={20} /><span>Add to playlist</span>
    </button>
    {#if missing}
      <button type="button" class="btn btn-ghost" data-testid="selection-download" onclick={() => run(downloadTracks)}>
        <Icon name="download" size={20} /><span>Download {missing}</span>
      </button>
    {/if}
  </div>
</div>

<style>
  .bar {
    position: fixed;
    left: 50%;
    bottom: calc(var(--player-h) + var(--tabbar-h) + var(--space-3));
    z-index: 34;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: calc(100vw - 2 * var(--space-3));
    padding: var(--space-2) var(--space-3) var(--space-2) var(--space-2);
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--bg-raised);
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7);
  }
  .count {
    margin-right: var(--space-2);
    font-weight: 500;
    white-space: nowrap;
  }
  .actions {
    display: flex;
    gap: var(--space-2);
  }
  .btn {
    white-space: nowrap;
  }
  @media (max-width: 900px) {
    .bar {
      left: var(--space-2);
      right: var(--space-2);
      transform: none;
      justify-content: space-between;
      border-radius: var(--radius);
    }
    .btn span {
      display: none;
    }
    .btn {
      padding: 0 var(--space-3);
    }
  }
</style>
