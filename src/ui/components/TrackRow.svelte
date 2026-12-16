<script lang="ts">
  import { downloads } from "../lib/downloads.svelte";
  import type { TrackItem } from "../lib/items";
  import { openMenu, type MenuItem } from "../lib/menu.svelte";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute } from "../lib/routes";
  import { longPress } from "../lib/longPress";
  import { selection, type SelectMode } from "../lib/selection.svelte";
  import { downloadTrack, trackMenu } from "../lib/trackActions";
  import Art from "./Art.svelte";
  import Icon from "./Icon.svelte";
  import TrackRowActions from "./TrackRowActions.svelte";

  let {
    track,
    row,
    number,
    showAlbum = true,
    tabindex = -1,
    extraMenu = [],
    onPlay,
    onSelect,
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
    /** Set by lists that support Shift-ranges; otherwise the row toggles itself. */
    onSelect?: (mode: SelectMode) => void;
    onFocus?: () => void;
  } = $props();

  const live = $derived(downloads.stateOf(track));
  const owned = $derived(live.availability === "owned");
  const current = $derived(playback.isCurrent(track));
  const selected = $derived(selection.has(track));

  const select = (mode: SelectMode) => (onSelect ? onSelect(mode) : selection.toggle(track));

  /** A song that still has to be downloaded does not interrupt what is playing. */
  function play() {
    if (current) playback.toggle();
    else if (!owned && playback.playing) void downloadTrack(track);
    else onPlay();
  }

  function onClick(e: MouseEvent) {
    if ((e.target as Element).closest("a, button")) return;
    if (e.shiftKey) select("range");
    else if (e.ctrlKey || e.metaKey || selection.active) select("toggle");
    else play();
  }

  function onKey(e: KeyboardEvent) {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter") play();
    else if (e.key === "x" || e.key === "X") select(e.shiftKey ? "range" : "toggle");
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
  class:selected
  class:dimmed={!owned}
  class:with-album={showAlbum}
  role="row"
  aria-rowindex={row + 1}
  aria-current={current ? "true" : undefined}
  aria-selected={selected}
  {tabindex}
  data-testid="song-row"
  data-row={row}
  data-availability={live.availability}
  data-selected={selected}
  use:longPress={() => select("toggle")}
  onclick={onClick}
  onkeydown={onKey}
  oncontextmenu={onContext}
  onfocus={onFocus}
>
  <div class="lead" role="gridcell">
    {#if selection.active}
      <span class="check" class:on={selected} data-testid="row-check">
        {#if selected}<Icon name="check" size={18} />{/if}
      </span>
    {:else if number != null}
      <span class="num">{number}</span>
    {:else}
      <Art url={track.coverUrl} label={track.albumTitle ?? track.title} size={40} dim={!owned} />
    {/if}
    {#if !selection.active}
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
    {/if}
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

  <TrackRowActions {track} {live} dim={!owned} {extraMenu} />
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) auto 48px 36px;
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
    grid-template-columns: 40px minmax(0, 3fr) minmax(0, 2fr) auto 48px 36px;
  }
  .row:hover,
  .row:focus-visible,
  .row.current {
    background: var(--bg-hover);
  }
  .row.selected {
    background: var(--bg-raised);
  }
  .row:focus-visible {
    outline-offset: -2px;
  }
  .check {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 2px solid var(--muted);
    border-radius: 4px;
    color: #000;
  }
  .check.on {
    border-color: #fff;
    background: #fff;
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
  .album {
    color: var(--muted);
  }
  .dimmed .title,
  .dimmed .sub,
  .dimmed .album {
    color: var(--dim);
  }
  @media (max-width: 900px) {
    .row.with-album {
      grid-template-columns: 40px minmax(0, 1fr) auto 48px 36px;
    }
    .album {
      display: none;
    }
  }
  @media (max-width: 480px) {
    .row,
    .row.with-album {
      grid-template-columns: 40px minmax(0, 1fr) auto 36px;
      gap: var(--space-2);
    }
  }
</style>
