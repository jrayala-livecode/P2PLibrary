<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import type { CatalogTrack } from "../lib/types";
  import SongRow from "../components/SongRow.svelte";
  import Shelf from "../components/Shelf.svelte";
  import CoverArt from "../components/CoverArt.svelte";

  let {
    onPlay,
    onExplore,
    onLibrary,
    onAdd,
    onArtist,
  }: {
    onPlay: (t: CatalogTrack) => void;
    onExplore: () => void;
    onLibrary: () => void;
    onAdd: (t: CatalogTrack) => void;
    onArtist: (id: string) => void;
  } = $props();

  let tracks = $state<CatalogTrack[]>([]);

  onMount(async () => {
    tracks = await api("/api/library");
  });

  let quick = $derived(tracks.filter((t) => t.availability === "owned").slice(0, 8));
</script>

<section data-testid="home-page" class="home">
  <h1>Home</h1>
  <div class="chips">
    <button type="button" class="chip" onclick={onExplore}>Explore</button>
    <button type="button" class="chip" onclick={onLibrary}>Library</button>
  </div>

  {#if quick.length}
    <Shelf title="Quick picks">
      {#each quick as t}
        <button type="button" class="tile" onclick={() => onPlay(t)}>
          <CoverArt url={t.coverUrl} label={t.title} size="lg" availability="owned" />
          <div class="t">{t.title}</div>
          <div class="s">{t.artistName}</div>
        </button>
      {/each}
    </Shelf>
    <h2>Songs from your library</h2>
    <ul class="list">
      {#each tracks.slice(0, 12) as t, i}
        <SongRow
          track={t}
          index={i + 1}
          onPlay={onPlay}
          onAdd={onAdd}
          onArtist={onArtist}
        />
      {/each}
    </ul>
  {:else}
    <p class="muted">Your library is empty or still scanning.</p>
    <button type="button" class="primary" onclick={onExplore}>Start exploring</button>
  {/if}
</section>

<style>
  h1 {
    margin: 0 0 var(--space-3);
    font-size: var(--fs-xl);
    font-weight: 700;
    letter-spacing: -0.04em;
  }
  h2 {
    margin: var(--space-5) 0 var(--space-3);
    font-size: 1.35rem;
  }
  .chips {
    display: flex;
    gap: var(--space-2);
    margin-bottom: var(--space-5);
  }
  .chip {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--bg-elevated);
    color: var(--ink);
  }
  .tile {
    width: 10rem;
    text-align: left;
    padding: 0;
  }
  .t {
    margin-top: var(--space-2);
    font-weight: 500;
  }
  .s,
  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
</style>
