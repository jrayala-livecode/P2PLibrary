<script lang="ts">
  import { api } from "../lib/api";
  import type { CatalogArtist, CatalogTrack } from "../lib/types";
  import SongRow from "../components/SongRow.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import Shelf from "../components/Shelf.svelte";
  import CoverArt from "../components/CoverArt.svelte";

  let {
    query = "",
    kick = 0,
    onArtist,
    onPlay,
    onAdd,
    onQuery,
  }: {
    query?: string;
    kick?: number;
    onArtist: (id: string) => void;
    onPlay: (t: CatalogTrack) => void;
    onAdd: (t: CatalogTrack) => void;
    onQuery?: (q: string) => void;
  } = $props();

  let q = $state("");
  let loading = $state(false);
  let artists = $state<CatalogArtist[]>([]);
  let recordings = $state<CatalogTrack[]>([]);
  let searched = $state(false);
  let lastKick = $state(0);

  $effect(() => {
    q = query;
  });

  $effect(() => {
    if (kick > 0 && kick !== lastKick) {
      lastKick = kick;
      void search(query || q);
    }
  });

  async function search(next = q) {
    const term = next.trim();
    onQuery?.(term);
    if (!term) return;
    loading = true;
    searched = true;
    try {
      const res = await api<{
        artists: Array<{ artistMbid: string; name: string; imageUrl?: string | null }>;
        recordings: CatalogTrack[];
      }>(`/api/search?q=${encodeURIComponent(term)}`);
      artists = res.artists.map((a) => ({
        artistMbid: a.artistMbid,
        name: a.name,
        imageUrl: a.imageUrl,
      }));
      recordings = res.recordings;
    } finally {
      loading = false;
    }
  }

  let top = $derived(recordings[0] ?? null);
</script>

<section data-testid="search-page" class="explore">
  <h1>Explore</h1>
  <p class="lead">Search MusicBrainz. Greyed tracks are not in your library — click to download.</p>

  <form
    class="mobile-search"
    onsubmit={(e) => {
      e.preventDefault();
      void search();
    }}
  >
    <input data-testid="search-input-mobile" type="search" placeholder="Search songs, albums, artists" bind:value={q} />
  </form>

  {#if loading}
    <p class="muted">Searching…</p>
  {:else if !searched}
    <p class="muted">Try an artist or song in the search bar.</p>
  {:else}
    {#if top}
      <button type="button" class="top" onclick={() => onPlay(top!)}>
        <CoverArt url={top.coverUrl} label={top.title} size="xl" availability={top.availability} />
        <div>
          <div class="eyebrow">Top result</div>
          <div class="top-title">{top.title}</div>
          <div class="muted">{top.artistName}</div>
          <span class="primary-like">Play</span>
        </div>
      </button>
    {/if}

    {#if artists.length}
      <Shelf title="Artists">
        {#each artists as a}
          <ArtistCard artist={a} onOpen={onArtist} />
        {/each}
      </Shelf>
    {/if}

    {#if recordings.length}
      <h2>Songs</h2>
      <ul class="list">
        {#each recordings as t, i}
          <SongRow track={t} index={i + 1} onPlay={onPlay} onAdd={onAdd} onArtist={onArtist} />
        {/each}
      </ul>
    {/if}
  {/if}
</section>

<style>
  h1 {
    margin: 0;
    font-size: var(--fs-xl);
    font-weight: 700;
    letter-spacing: -0.04em;
  }
  .lead {
    color: var(--muted);
    max-width: 36rem;
  }
  .mobile-search {
    margin: var(--space-4) 0;
  }
  .mobile-search input {
    background: var(--bg-elevated);
    border-radius: var(--radius);
    padding: 0.85rem 1.2rem;
  }
  @media (min-width: 900px) {
    .mobile-search {
      display: none;
    }
  }
  .top {
    display: flex;
    gap: var(--space-4);
    text-align: left;
    margin: var(--space-5) 0;
    padding: var(--space-3);
    background: var(--bg-elevated);
    border-radius: 12px;
    width: 100%;
  }
  .eyebrow {
    color: var(--muted);
    font-size: var(--fs-sm);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .top-title {
    font-size: 1.8rem;
    font-weight: 700;
  }
  .primary-like {
    display: inline-block;
    margin-top: var(--space-3);
    background: var(--accent);
    color: #fff;
    border-radius: var(--radius);
    padding: 0.45rem 1.2rem;
    font-size: var(--fs-sm);
  }
  h2 {
    margin: var(--space-5) 0 var(--space-3);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .muted {
    color: var(--muted);
  }
</style>
