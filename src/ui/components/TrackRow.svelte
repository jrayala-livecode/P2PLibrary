<script lang="ts">
  import { downloads } from "../lib/downloads.svelte";
  import { clock } from "../lib/format";
  import type { TrackItem } from "../lib/items";
  import { openMenu, type MenuItem } from "../lib/menu.svelte";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute } from "../lib/routes";
  import { downloadTrack, trackMenu } from "../lib/trackActions";
  import Art from "./Art.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import ProgressRing from "./ProgressRing.svelte";

  let {
    track,
    row,
    number,
    showAlbum = true,
    tabindex = -1,
    extraMenu = [],
    onPlay,
    onFocus,
  }: {
    track: TrackItem;
    /** Zero-based position in the list. */
    row: number;
    /** Track number shown instead of the artwork. */
    number?: number;
    showAlbum?: boolean;
    tabindex?: number;
    extraMenu?: MenuItem[];
    onPlay: () => void;
    onFocus?: () => void;
  } = $props();

  const live = $derived(downloads.stateOf(track));
  const owned = $derived(live.availability === "owned");
  const busy = $derived(live.availability === "queued" || live.availability === "downloading");
  const current = $derived(playback.isCurrent(track));

  function play() {
    if (current) playback.toggle();
    else onPlay();
  }

  function onClick(e: MouseEvent) {
    if ((e.target as Element).closest("a, button")) return;
    play();
  }

  function onKey(e: KeyboardEvent) {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter") play();
    else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
      openMenu(e.currentTarget as HTMLElement, trackMenu(track, extraMenu));
    } else return;
    e.preventDefault();
  }

  function onContext(e: MouseEvent) {
    e.preventDefault();
    openMenu({ x: e.clientX, y: e.clientY }, trackMenu(track, extraMenu));
  }
</script>

<div
  class="row"
  class:current
  class:dimmed={!owned}
  class:with-album={showAlbum}
  role="row"
  aria-rowindex={row + 1}
  aria-current={current ? "true" : undefined}
  {tabindex}
  data-testid="song-row"
  data-row={row}
  data-availability={live.availability}
  onclick={onClick}
  onkeydown={onKey}
  oncontextmenu={onContext}
  onfocus={onFocus}
>
  <div class="lead" role="gridcell">
    {#if number != null}
      <span class="num">{number}</span>
    {:else}
      <Art url={track.coverUrl} label={track.albumTitle ?? track.title} size={40} dim={!owned} />
    {/if}
    <button
      type="button"
      class="play"
      class:solid={number != null}
      tabindex="-1"
      data-testid="play-recording"
      aria-label="{current && playback.playing ? 'Pause' : 'Play'} {track.title}"
      onclick={play}
    >
      <Icon name={current && playback.playing ? "pause" : "play"} size={22} />
    </button>
  </div>

  <div class="main" role="gridcell">
    <div class="title ellipsis">{track.title}</div>
    <div class="sub ellipsis">
      {#if track.artistMbid}
        <a class="link" tabindex="-1" href={formatRoute({ name: "artist", id: track.artistMbid })}
          >{track.artistName}</a
        >
      {:else}
        {track.artistName}
      {/if}
    </div>
  </div>

  {#if showAlbum}
    <div class="album ellipsis" role="gridcell">
      {#if track.releaseMbid && track.albumTitle}
        <a
          class="link"
          tabindex="-1"
          href={formatRoute({ name: "album", id: track.releaseMbid, source: "release" })}
          >{track.albumTitle}</a
        >
      {:else}
        {track.albumTitle ?? ""}
      {/if}
    </div>
  {/if}

  <div class="state" role="gridcell">
    {#if busy}
      <ProgressRing
        value={live.availability === "queued" ? null : live.progress}
        label={live.availability === "queued" ? "Queued" : "Downloading"}
      />
    {:else if live.availability === "failed"}
      <span class="failed" title="Download failed"><Icon name="error" size={20} /></span>
    {:else if !owned}
      <IconButton
        icon="download"
        label="Download {track.title}"
        size={32}
        iconSize={20}
        tabindex={-1}
        data-testid="download-track"
        onclick={() => downloadTrack(track)}
      />
    {/if}
  </div>

  <div class="dur" role="gridcell">{clock(track.durationSec)}</div>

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
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) 36px 48px 36px;
    align-items: center;
    gap: var(--space-3);
    height: var(--row-h);
    padding: 0 var(--space-2);
    border-radius: var(--radius-sm);
    border-bottom: 1px solid var(--line);
    cursor: pointer;
    user-select: none;
  }
  .row.with-album {
    grid-template-columns: 40px minmax(0, 3fr) minmax(0, 2fr) 36px 48px 36px;
  }
  .row:hover,
  .row:focus-visible,
  .row.current {
    background: var(--bg-hover);
  }
  .row:focus-visible {
    outline-offset: -2px;
  }
  .lead {
    position: relative;
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
  }
  .num {
    color: var(--muted);
  }
  .play {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 0;
    border-radius: var(--radius-sm);
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    opacity: 0;
    transition: opacity var(--fade);
  }
  .play.solid {
    background: #1d1d1d;
  }
  .row:hover .play,
  .row:focus-visible .play,
  .row.current .play,
  .play:focus-visible {
    opacity: 1;
  }
  .main {
    min-width: 0;
  }
  .title {
    font-weight: 500;
  }
  .sub,
  .album,
  .dur {
    color: var(--muted);
  }
  .dimmed .title {
    color: var(--dim);
  }
  .dimmed .sub,
  .dimmed .album,
  .dimmed .dur {
    color: var(--dim);
  }
  .state {
    display: grid;
    place-items: center;
  }
  .failed {
    color: var(--danger);
  }
  .dur {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  @media (hover: hover) {
    .state :global([data-testid="download-track"]),
    .more :global(.icon-btn) {
      opacity: 0;
    }
    .row:hover :global(.icon-btn),
    .row:focus-within :global(.icon-btn),
    .row.current :global(.icon-btn) {
      opacity: 1;
    }
  }
  @media (max-width: 900px) {
    .row.with-album {
      grid-template-columns: 40px minmax(0, 1fr) 36px 48px 36px;
    }
    .album {
      display: none;
    }
  }
  @media (max-width: 480px) {
    .row,
    .row.with-album {
      grid-template-columns: 40px minmax(0, 1fr) 32px 36px;
      gap: var(--space-2);
    }
    .dur {
      display: none;
    }
  }
</style>
