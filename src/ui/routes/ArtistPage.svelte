<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import type { CatalogAlbum, CatalogArtist, CatalogTrack } from "../lib/types";
  import CoverArt from "../components/CoverArt.svelte";
  import SongRow from "../components/SongRow.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import Shelf from "../components/Shelf.svelte";

  let {
    id,
    onAlbum,
    onArtist,
    onBack,
    onPlay,
    onAdd,
  }: {
    id: string;
    onAlbum: (id: string) => void;
    onArtist: (id: string) => void;
    onBack: () => void;
    onPlay: (t: CatalogTrack) => void;
    onAdd: (t: CatalogTrack) => void;
  } = $props();

  let name = $state("");
  let imageUrl = $state<string | null>(null);
  let bio = $state<string | null>(null);
  let bioOpen = $state(false);
  let topTracks = $state<CatalogTrack[]>([]);
  let albums = $state<CatalogAlbum[]>([]);
  let suggested = $state<CatalogArtist[]>([]);

  onMount(async () => {
    const a = await api<{
      name: string;
      imageUrl: string | null;
      bio: { text: string } | null;
      topTracks: CatalogTrack[];
      albums: CatalogAlbum[];
      suggestedArtists: CatalogArtist[];
    }>(`/api/artists/${id}`);
    name = a.name;
    imageUrl = a.imageUrl;
    bio = a.bio?.text ?? null;
    topTracks = a.topTracks;
    albums = a.albums;
    suggested = a.suggestedArtists;
  });
</script>

<section data-testid="artist-page" class="artist">
  <button type="button" class="back" onclick={onBack}>← Back</button>
  <header class="hero">
    <CoverArt url={imageUrl} label={name} size="lg" round availability="owned" />
    <div>
      <div class="eyebrow">Artist</div>
      <h1>{name || "Artist"}</h1>
      {#if bio}
        <p class="bio">
          {bioOpen ? bio : bio.slice(0, 220)}{!bioOpen && bio.length > 220 ? "…" : ""}
          {#if bio.length > 220}
            <button type="button" class="more" onclick={() => (bioOpen = !bioOpen)}
              >{bioOpen ? "Show less" : "Show more"}</button
            >
          {/if}
        </p>
      {/if}
      {#if topTracks[0]}
        <button type="button" class="primary" onclick={() => onPlay(topTracks[0])}>Play</button>
      {/if}
    </div>
  </header>

  {#if topTracks.length}
    <h2>Popular</h2>
    <ul class="list">
      {#each topTracks as t, i}
        <SongRow track={t} index={i + 1} onPlay={onPlay} onAdd={onAdd} onArtist={onArtist} />
      {/each}
    </ul>
  {/if}

  {#if albums.length}
    <Shelf title="Albums">
      {#each albums as a}
        <AlbumCard album={a} onOpen={onAlbum} />
      {/each}
    </Shelf>
  {/if}

  {#if suggested.length}
    <Shelf title="Fans also like">
      {#each suggested as a}
        <ArtistCard artist={a} onOpen={onArtist} />
      {/each}
    </Shelf>
  {/if}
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
    margin: 0.2rem 0 var(--space-2);
    font-size: clamp(2rem, 6vw, 3.5rem);
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  .bio {
    color: var(--muted);
    max-width: 40rem;
  }
  .more {
    color: var(--ink);
    padding: 0;
    margin-left: 0.35rem;
  }
  h2 {
    margin: var(--space-5) 0 var(--space-3);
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
