<script lang="ts">
  import { queueTracks, pickPlaylistFor } from "../lib/collectionActions";
  import type { TrackState } from "../lib/downloads.svelte";
  import { clock } from "../lib/format";
  import type { TrackItem } from "../lib/items";
  import { openMenu, type MenuItem } from "../lib/menu.svelte";
  import { downloadTrack, trackMenu } from "../lib/trackActions";
  import IconButton from "./IconButton.svelte";
  import ProgressRing from "./ProgressRing.svelte";

  let {
    track,
    live,
    dim = false,
    extraMenu = [],
  }: {
    track: TrackItem;
    /** Availability with any running download applied. */
    live: TrackState;
    dim?: boolean;
    extraMenu?: MenuItem[];
  } = $props();

  const busy = $derived(live.availability === "queued" || live.availability === "downloading");
  const button = { size: 32, iconSize: 20, tabindex: -1 } as const;
</script>

<div class="acts" role="gridcell">
  <span class="quiet">
    <IconButton
      {...button}
      icon="queue"
      label="Add {track.title} to queue"
      data-testid="row-add-queue"
      onclick={() => queueTracks([track])}
    />
    <IconButton
      {...button}
      icon="playlistAdd"
      label="Add {track.title} to playlist"
      data-testid="row-add-playlist"
      onclick={() => pickPlaylistFor([track])}
    />
  </span>
  {#if busy}
    <span class="slot">
      <ProgressRing
        value={live.availability === "queued" ? null : live.progress}
        label={live.availability === "queued" ? "Queued" : "Downloading"}
      />
    </span>
  {:else if live.availability === "failed"}
    <span class="failed">
      <IconButton
        {...button}
        icon="refresh"
        label="Download failed. Try {track.title} again"
        data-testid="retry-download"
        onclick={() => downloadTrack(track)}
      />
    </span>
  {:else if live.availability !== "owned"}
    <span class="reveal">
      <IconButton
        {...button}
        icon="download"
        label="Download {track.title}"
        data-testid="download-track"
        onclick={() => downloadTrack(track)}
      />
    </span>
  {/if}
</div>

<div class="dur" class:dim role="gridcell">{clock(track.durationSec)}</div>

<div class="more" role="gridcell">
  <IconButton
    icon="more"
    label="More actions for {track.title}"
    size={36}
    tabindex={-1}
    data-testid="track-menu"
    onclick={(e) => openMenu(e.currentTarget as HTMLElement, trackMenu(track, extraMenu))}
  />
</div>

<style>
  .acts {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-1);
    /* Room for all three buttons, so the columns line up from row to row. */
    min-width: 104px;
  }
  .reveal,
  .quiet {
    display: contents;
  }
  .slot {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
  }
  .failed :global(.icon-btn) {
    color: var(--danger);
  }
  .dur {
    color: var(--muted);
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .dur.dim {
    color: var(--dim);
  }
  @media (hover: hover) {
    /* Always there to be found, at full strength once the row has the pointer or focus. */
    .quiet :global(.icon-btn) {
      opacity: 0.55;
    }
    :global([role="row"]:is(:hover, :focus-within, [aria-current="true"])) .quiet :global(.icon-btn) {
      opacity: 1;
    }
    .reveal :global(.icon-btn),
    .more :global(.icon-btn) {
      opacity: 0;
    }
    :global([role="row"]:is(:hover, :focus-within, [aria-current="true"])) .reveal :global(.icon-btn),
    :global([role="row"]:is(:hover, :focus-within, [aria-current="true"])) .more :global(.icon-btn) {
      opacity: 1;
    }
  }
  @media (pointer: coarse) {
    .acts :global(.icon-btn) {
      width: 40px !important;
      height: 40px !important;
    }
  }
  @media (max-width: 480px) {
    .acts {
      min-width: 0;
      gap: 0;
    }
    .dur {
      display: none;
    }
  }
</style>
