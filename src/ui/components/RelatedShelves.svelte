<script lang="ts">
  import type { AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import AlbumCard from "./AlbumCard.svelte";
  import ArtistCard from "./ArtistCard.svelte";
  import Shelf from "./Shelf.svelte";
  import TrackList from "./TrackList.svelte";

  let {
    artists = [],
    albums = [],
    tracks = [],
    artistTitle = "You might like",
    albumTitle = "Similar albums",
    songTitle = "Similar songs",
    compact = false,
  }: {
    artists?: ArtistItem[];
    albums?: AlbumItem[];
    tracks?: TrackItem[];
    artistTitle?: string;
    albumTitle?: string;
    songTitle?: string;
    /** Fewer rows for Now Playing. */
    compact?: boolean;
  } = $props();

  const songLimit = $derived(compact ? 4 : undefined);
</script>

{#if artists.length}
  <Shelf title={artistTitle} testid="related-artists">
    {#each artists as artist (artist.artistMbid ?? artist.name)}
      <ArtistCard {artist} />
    {/each}
  </Shelf>
{/if}
{#if albums.length}
  <Shelf title={albumTitle} testid="related-albums">
    {#each albums as album (album.key)}
      <AlbumCard {album} />
    {/each}
  </Shelf>
{/if}
{#if tracks.length}
  <section class="songs" data-testid="related-songs">
    <h2>{songTitle}</h2>
    <TrackList {tracks} label={songTitle} limit={songLimit} />
  </section>
{/if}

<style>
  .songs {
    margin-top: var(--space-4);
  }
  h2 {
    margin: 0 0 var(--space-2);
  }
</style>
