<script lang="ts">
  import { isBusy } from "../lib/api";
  import { cached, invalidate } from "../lib/cache.svelte";
  import type { AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import { playback } from "../lib/playback.svelte";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Art from "../components/Art.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import CollectionActions from "../components/CollectionActions.svelte";
  import RelatedShelves from "../components/RelatedShelves.svelte";
  import Icon from "../components/Icon.svelte";
  import LoadError from "../components/LoadError.svelte";
  import Shelf from "../components/Shelf.svelte";
  import SkeletonRow from "../components/SkeletonRow.svelte";
  import TrackList from "../components/TrackList.svelte";

  type Artist = {
    artistMbid: string;
    name: string;
    imageUrl: string | null;
    bio: { text: string; source: string } | null;
    topTracks: TrackItem[];
    topTracksUnavailable?: boolean;
    albums: AlbumItem[];
    suggestedArtists: ArtistItem[];
  };

  const TOP_ROWS = 5;

  let { id }: { id: string } = $props();

  let related = $state<{ artists: import("../lib/items").ArtistItem[]; albums: import("../lib/items").AlbumItem[]; tracks: import("../lib/items").TrackItem[] } | null>(null);
  let artist = $state<Artist | null>(null);
  let failed = $state<{ busy: boolean } | null>(null);
  let attempt = $state(0);
  $effect(() => {
    id;
    related = null;
    let stale = false;
    cached<NonNullable<typeof related>>(`/api/artists/${encodeURIComponent(id)}/related`).then(
      (d) => { if (!stale) related = d; },
      () => { if (!stale) related = { artists: [], albums: [], tracks: [] }; },
    );
    return () => (stale = true);
  });

  let allSongs = $state(false);
  let fullBio = $state(false);

  const url = $derived(`/api/artists/${encodeURIComponent(id)}`);

  /** Drops the cached answer first, so a page that loaded without its songs is fetched again. */
  function retry() {
    invalidate(url);
    attempt += 1;
  }

  $effect(() => {
    attempt;
    artist = null;
    failed = null;
    let stale = false;
    cached<Artist>(url).then(
      (data) => {
        if (!stale) artist = data;
      },
      (err) => {
        if (!stale) failed = { busy: isBusy(err) };
      },
    );
    return () => (stale = true);
  });

  const shuffle = () =>
    artist &&
    playback.playTracks(artist.topTracks, Math.floor(Math.random() * artist.topTracks.length), {
      shuffle: true,
    });
</script>

<section data-testid="artist-page">
  {#if failed}
    <LoadError busy={failed.busy} what="this artist" onRetry={retry} />
  {:else if !artist}
    <div class="hero"><div class="skeleton name"></div></div>
    {#each { length: TOP_ROWS } as _}<SkeletonRow />{/each}
  {:else}
    <header class="hero">
      {#if artist.imageUrl}
        <div class="bg" style:background-image="url({artist.imageUrl})"></div>
      {/if}
      <div class="who">
        <Art url={artist.imageUrl} label={artist.name} icon="person" size={160} round eager />
        <div>
          <p class="kind">Artist</p>
          <h1 data-testid="artist-name">{artist.name}</h1>
          <div class="actions">
            <button
              type="button"
              class="btn btn-primary"
              data-testid="artist-play"
              disabled={artist.topTracks.length === 0}
              onclick={() => playback.playTracks(artist!.topTracks)}
            >
              <Icon name="play" size={20} /> Play
            </button>
            <button
              type="button"
              class="btn btn-ghost"
              disabled={artist.topTracks.length === 0}
              onclick={shuffle}
            >
              <Icon name="shuffle" size={20} /> Shuffle
            </button>
            <CollectionActions
              load={() => artist!.topTracks}
              disabled={artist.topTracks.length === 0}
            />
          </div>
        </div>
      </div>
    </header>

    {#if artist.topTracks.length}
      <section class="block">
        <header>
          <h2>Songs</h2>
          {#if artist.topTracks.length > TOP_ROWS}
            <button type="button" class="btn btn-ghost" onclick={() => (allSongs = !allSongs)}>
              {allSongs ? "Show less" : "Show all"}
            </button>
          {/if}
        </header>
        <TrackList
          tracks={artist.topTracks}
          limit={allSongs ? undefined : TOP_ROWS}
          label="Songs by {artist.name}"
          showAlbum
        />
      </section>
    {/if}

    {#if artist.topTracksUnavailable}
      <section class="block" data-testid="artist-songs-error">
        <header><h2>Songs</h2></header>
        <LoadError what="songs" inline onRetry={retry} />
      </section>
    {/if}

    {#if artist.albums.length}
      <Shelf title="Albums" testid="artist-albums">
        {#each artist.albums as album (album.key)}<AlbumCard {album} showArtist={false} />{/each}
      </Shelf>
    {/if}

    {#if artist.bio}
      <section class="block about">
        <h2>About</h2>
        <p class:clamp={!fullBio}>{artist.bio.text}</p>
        {#if artist.bio.text.length > 320}
          <button type="button" class="btn btn-ghost" onclick={() => (fullBio = !fullBio)}>
            {fullBio ? "Less" : "More"}
          </button>
        {/if}
      </section>
    {/if}

    {#if artist.suggestedArtists.length}
      <Shelf title="Fans also like" testid="artist-suggested">
        {#each artist.suggestedArtists as other (other.artistMbid)}<ArtistCard artist={other} />{/each}
      </Shelf>
    {/if}
    {#if related}
      <RelatedShelves
        artists={related.artists}
        albums={related.albums}
        tracks={related.tracks}
        artistTitle="You might like"
      />
    {/if}
  {/if}
</section>

<style>
  .hero {
    position: relative;
    display: flex;
    align-items: flex-end;
    min-height: 280px;
    margin: calc(-1 * var(--space-3)) calc(-1 * var(--page-pad)) 0;
    padding: var(--space-5) var(--page-pad);
    overflow: hidden;
  }
  .bg {
    position: absolute;
    inset: -40px;
    background-size: cover;
    background-position: center 25%;
    filter: blur(40px) brightness(0.45);
    mask-image: linear-gradient(#000 40%, transparent);
  }
  .who {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-5);
    min-width: 0;
  }
  .kind {
    color: #d0d0d0;
    font-weight: 500;
  }
  h1 {
    font-size: clamp(var(--fs-xl), 5vw, var(--fs-hero));
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .name {
    width: 320px;
    height: 48px;
  }
  .actions {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .block {
    margin-top: var(--space-5);
  }
  .block header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--space-2);
  }
  .block .btn {
    height: 32px;
    font-size: var(--fs-sm);
  }
  .about p {
    max-width: 72ch;
    margin: var(--space-2) 0;
    color: #d0d0d0;
    white-space: pre-line;
  }
  .clamp {
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  @media (max-width: 767px) {
    .who {
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-3);
    }
    .who :global(.art) {
      width: 112px !important;
    }
  }
</style>
