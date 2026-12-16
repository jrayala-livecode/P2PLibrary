<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import type { CatalogTrack } from "../lib/types";
  import SongRow from "../components/SongRow.svelte";
  import CoverArt from "../components/CoverArt.svelte";

  let {
    onPlay,
    onAdd,
    onArtist,
    onPlaylist,
  }: {
    onPlay: (t: CatalogTrack) => void;
    onAdd: (t: CatalogTrack) => void;
    onArtist: (id: string) => void;
    onPlaylist: (id: string) => void;
  } = $props();

  type Tab = "playlists" | "songs" | "albums" | "artists";
  let tab = $state<Tab>("playlists");
  let tracks = $state<CatalogTrack[]>([]);
  let playlists = $state<Array<{ id: string; name: string; trackCount: number }>>([]);
  let newName = $state("");

  async function load() {
    tracks = await api("/api/library");
    playlists = await api("/api/playlists");
  }

  onMount(load);

  let albums = $derived(
    Object.values(
      tracks.reduce(
        (acc, t) => {
          const key = `${t.artistName}|||${t.releaseMbid || t.title}`;
          if (!acc[key]) {
            acc[key] = {
              title: t.title,
              artist: t.artistName,
              coverUrl: t.coverUrl,
              count: 0,
            };
          }
          acc[key].count += 1;
          return acc;
        },
        {} as Record<string, { title: string; artist: string; coverUrl?: string | null; count: number }>,
      ),
    ),
  );

  let artists = $derived(
    Object.values(
      tracks.reduce(
        (acc, t) => {
          const key = t.artistMbid || t.artistName;
          if (!acc[key]) acc[key] = { name: t.artistName, mbid: t.artistMbid, count: 0 };
          acc[key].count += 1;
          return acc;
        },
        {} as Record<string, { name: string; mbid?: string | null; count: number }>,
      ),
    ),
  );

  async function createPlaylist() {
    const pl = await api<{ id: string }>("/api/playlists", {
      method: "POST",
      body: JSON.stringify({ name: newName || "New playlist" }),
    });
    newName = "";
    await load();
    onPlaylist(pl.id);
  }
</script>

<section data-testid="library-page" class="library">
  <h1>Library</h1>
  <div class="tabs" role="tablist">
    <button type="button" class:active={tab === "playlists"} onclick={() => (tab = "playlists")}
      >Playlists</button
    >
    <button type="button" class:active={tab === "songs"} onclick={() => (tab = "songs")}>Songs</button>
    <button type="button" class:active={tab === "albums"} onclick={() => (tab = "albums")}>Albums</button>
    <button type="button" class:active={tab === "artists"} onclick={() => (tab = "artists")}
      >Artists</button
    >
  </div>

  {#if tab === "playlists"}
    <div class="create">
      <input type="text" placeholder="New playlist" bind:value={newName} data-testid="new-playlist-name" />
      <button type="button" class="primary" data-testid="create-playlist" onclick={createPlaylist}
        >Create</button
      >
    </div>
    <div class="grid">
      {#each playlists as p}
        <button type="button" class="pcard" data-testid="playlist-card" onclick={() => onPlaylist(p.id)}>
          <div class="pcover">{p.name.slice(0, 1)}</div>
          <div class="title">{p.name}</div>
          <div class="sub">{p.trackCount} songs</div>
        </button>
      {/each}
    </div>
  {:else if tab === "songs"}
    <ul class="list">
      {#each tracks as t, i}
        <SongRow track={t} index={i + 1} onPlay={onPlay} onAdd={onAdd} onArtist={onArtist} />
      {/each}
    </ul>
  {:else if tab === "albums"}
    <div class="grid">
      {#each albums as a}
        <div class="pcard">
          <CoverArt url={a.coverUrl} label={a.title} size="lg" availability="owned" />
          <div class="title">{a.title}</div>
          <div class="sub">{a.artist} · {a.count}</div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="grid">
      {#each artists as a}
        <button
          type="button"
          class="pcard center"
          onclick={() => a.mbid && onArtist(a.mbid)}
          disabled={!a.mbid}
        >
          <CoverArt url={null} label={a.name} size="md" round availability="owned" />
          <div class="title">{a.name}</div>
          <div class="sub">{a.count} songs</div>
        </button>
      {/each}
    </div>
  {/if}
</section>

<style>
  h1 {
    margin: 0 0 var(--space-4);
    font-size: var(--fs-xl);
    font-weight: 700;
  }
  .tabs {
    display: flex;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
    flex-wrap: wrap;
  }
  .tabs button {
    border-radius: var(--radius);
    border: 1px solid var(--line);
    color: var(--muted);
  }
  .tabs button.active {
    background: var(--ink);
    color: #111;
    border-color: var(--ink);
  }
  .create {
    display: flex;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
  }
  .create input {
    background: var(--bg-elevated);
    border-radius: var(--radius-sm);
    padding: 0.65rem 0.9rem;
    max-width: 16rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: var(--space-4);
  }
  .pcard {
    text-align: left;
    padding: 0;
  }
  .pcover {
    aspect-ratio: 1;
    border-radius: 8px;
    background: linear-gradient(145deg, #333, #151515);
    display: grid;
    place-items: center;
    font-size: 2rem;
    font-weight: 700;
    margin-bottom: var(--space-2);
  }
  .title {
    font-weight: 500;
  }
  .sub {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .center {
    text-align: center;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
</style>
