<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import type { CatalogTrack } from "../lib/types";
  import CoverArt from "../components/CoverArt.svelte";
  import SongRow from "../components/SongRow.svelte";

  let {
    id,
    onBack,
    onPlay,
    onAdd,
    onArtist,
  }: {
    id: string;
    onBack: () => void;
    onPlay: (t: CatalogTrack) => void;
    onAdd: (t: CatalogTrack) => void;
    onArtist: (id: string) => void;
  } = $props();

  let title = $state("");
  let artistName = $state("");
  let artistMbid = $state<string | null>(null);
  let coverUrl = $state<string | null>(null);
  let ownedCount = $state(0);
  let trackCount = $state(0);
  let tracks = $state<CatalogTrack[]>([]);

  onMount(async () => {
    try {
      const release = await api<{
        title: string;
        artistName: string;
        artistMbid?: string | null;
        coverUrl: string | null;
        ownedCount: number;
        trackCount: number;
        tracks: CatalogTrack[];
      }>(`/api/releases/${id}`);
      title = release.title;
      artistName = release.artistName;
      artistMbid = release.artistMbid ?? null;
      coverUrl = release.coverUrl;
      ownedCount = release.ownedCount;
      trackCount = release.trackCount;
      tracks = release.tracks;
    } catch {
      title = "Release unavailable";
    }
  });
</script>

<section data-testid="album-page" class="album">
  <button type="button" class="back" onclick={onBack}>← Back</button>
  <header class="hero">
    <CoverArt url={coverUrl} label={title} size="xl" availability="owned" />
    <div>
      <div class="eyebrow">Album</div>
      <h1>{title}</h1>
      <p class="muted">
        {#if artistMbid}
          <button type="button" class="link" onclick={() => onArtist(artistMbid!)}>{artistName}</button>
        {:else}
          {artistName}
        {/if}
        · {ownedCount} of {trackCount} in library
      </p>
      {#if tracks[0]}
        <button type="button" class="primary" onclick={() => onPlay(tracks[0])}>Play</button>
      {/if}
    </div>
  </header>

  <ul class="list">
    {#each tracks as t, i}
      <SongRow track={t} index={i + 1} onPlay={onPlay} onAdd={onAdd} onArtist={onArtist} />
    {/each}
  </ul>
</section>

<style>
  .back {
    color: var(--muted);
    padding: 0;
    margin-bottom: var(--space-3);
  }
  .hero {
    display: flex;
    gap: var(--space-4);
    align-items: end;
    margin-bottom: var(--space-5);
  }
  .eyebrow {
    color: var(--muted);
    font-size: var(--fs-sm);
    text-transform: uppercase;
  }
  h1 {
    margin: 0.2rem 0;
    font-size: clamp(1.8rem, 5vw, 3rem);
    font-weight: 800;
  }
  .muted {
    color: var(--muted);
  }
  .link {
    padding: 0;
    color: var(--muted);
  }
  .link:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  @media (max-width: 700px) {
    .hero {
      flex-direction: column;
      align-items: start;
    }
  }
</style>
