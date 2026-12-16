<script lang="ts">
  import type { CatalogTrack } from "../lib/types";
  import CoverArt from "./CoverArt.svelte";

  let {
    track,
    index = null,
    onPlay,
    onArtist,
    onAdd,
  }: {
    track: CatalogTrack;
    index?: number | null;
    onPlay: (t: CatalogTrack) => void;
    onArtist?: (id: string) => void;
    onAdd?: (t: CatalogTrack) => void;
  } = $props();
</script>

<li
  class="row"
  class:missing={track.availability !== "owned"}
  data-availability={track.availability}
  data-testid="song-row"
>
  {#if index != null}
    <span class="idx">{index}</span>
  {/if}
  <button type="button" class="main" data-testid="play-recording" onclick={() => onPlay(track)}>
    <CoverArt url={track.coverUrl} label={track.title} size="md" availability={track.availability} />
    <div class="meta">
      <div class="title">
        {track.title}
        {#if track.availability === "missing"}
          <span class="glyph" title="Not in library">⬇</span>
        {:else if track.availability === "downloading" || track.availability === "queued"}
          <span class="glyph">…</span>
        {/if}
      </div>
      <div class="sub">
        {#if track.artistMbid && onArtist}
          <span
            class="link"
            role="link"
            tabindex="0"
            onclick={(e) => {
              e.stopPropagation();
              onArtist(track.artistMbid!);
            }}
            onkeydown={(e) => {
              if (e.key === "Enter") {
                e.stopPropagation();
                onArtist(track.artistMbid!);
              }
            }}>{track.artistName}</span
          >
        {:else}
          {track.artistName}
        {/if}
        {#if track.durationSec != null}
          · {track.durationSec}s
        {/if}
      </div>
    </div>
  </button>
  {#if onAdd}
    <button type="button" class="add" data-testid="add-to-playlist" onclick={() => onAdd(track)}
      >+</button
    >
  {/if}
</li>

<style>
  .row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: var(--space-2);
    align-items: center;
    padding: 0.4rem 0.35rem;
    border-radius: var(--radius-sm);
  }
  .row:hover {
    background: var(--bg-highlight);
  }
  .missing .title {
    color: var(--muted-deep);
  }
  .idx {
    width: 1.5rem;
    text-align: right;
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .main {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    text-align: left;
    padding: 0;
    min-width: 0;
    width: 100%;
  }
  .meta {
    min-width: 0;
  }
  .title {
    font-weight: 500;
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }
  .sub,
  .glyph {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .link {
    padding: 0;
    color: var(--muted);
  }
  .link:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .add {
    color: var(--muted);
    font-size: 1.2rem;
    padding: 0.25rem 0.55rem;
  }
</style>
