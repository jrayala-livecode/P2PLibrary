<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import type { CatalogTrack } from "../lib/types";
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
    onPlay: (t: CatalogTrack, queue?: string[]) => void;
    onAdd: (t: CatalogTrack) => void;
    onArtist: (id: string) => void;
  } = $props();

  let name = $state("");
  let tracks = $state<CatalogTrack[]>([]);

  async function load() {
    const pl = await api<{ name: string; tracks: CatalogTrack[] }>(`/api/playlists/${id}`);
    name = pl.name;
    tracks = pl.tracks;
  }

  onMount(load);

  function playAll() {
    if (!tracks[0]) return;
    onPlay(
      tracks[0],
      tracks.map((t) => t.recordingMbid),
    );
  }

  async function remove(t: CatalogTrack) {
    await api(`/api/playlists/${id}/tracks/${t.recordingMbid}`, { method: "DELETE" });
    await load();
  }
</script>

<section data-testid="playlist-page" class="playlist">
  <button type="button" class="back" onclick={onBack}>← Back</button>
  <header class="hero">
    <div class="cover">{name.slice(0, 1) || "P"}</div>
    <div>
      <div class="eyebrow">Playlist</div>
      <h1>{name}</h1>
      <p class="muted">{tracks.length} songs</p>
      <button type="button" class="primary" data-testid="playlist-play" onclick={playAll}
        >Play</button
      >
    </div>
  </header>

  {#if tracks.length === 0}
    <p class="muted">Add songs from search or an album.</p>
  {:else}
    <ul class="list">
      {#each tracks as t, i}
        <li class="wrap">
          <SongRow
            track={t}
            index={i + 1}
            onPlay={(track) => onPlay(track, tracks.map((x) => x.recordingMbid))}
            onAdd={onAdd}
            onArtist={onArtist}
          />
          <button type="button" class="rm" onclick={() => remove(t)}>Remove</button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .back {
    color: var(--muted);
    padding: 0;
  }
  .hero {
    display: flex;
    gap: var(--space-4);
    align-items: end;
    margin: var(--space-3) 0 var(--space-5);
  }
  .cover {
    width: 12rem;
    height: 12rem;
    border-radius: 8px;
    background: linear-gradient(145deg, #3a3a3a, #151515);
    display: grid;
    place-items: center;
    font-size: 3rem;
    font-weight: 700;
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
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .wrap {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-2);
  }
  .rm {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
