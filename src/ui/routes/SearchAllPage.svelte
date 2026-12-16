<script lang="ts">
  import type { AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import { sourceFor } from "../lib/pagedSource.svelte";
  import { router } from "../lib/router.svelte";
  import { SEARCH_KINDS, type SearchKind } from "../lib/routes";
  import AlbumCard from "../components/AlbumCard.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import Chip from "../components/Chip.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";
  import VirtualTrackList from "../components/VirtualTrackList.svelte";

  /** MusicBrainz reports far more hits than are worth paging through. */
  const PAGING = { pageSize: 50, maxTotal: 500 };
  const LABEL: Record<SearchKind, string> = { songs: "Songs", albums: "Albums", artists: "Artists" };

  let { kind, q }: { kind: SearchKind; q: string } = $props();

  const url = $derived(`/api/search/${kind}?q=${encodeURIComponent(q.trim())}`);
  const songs = $derived(kind === "songs" ? sourceFor<TrackItem>(url, PAGING) : null);
  const albums = $derived(kind === "albums" ? sourceFor<AlbumItem>(url, PAGING) : null);
  const artists = $derived(kind === "artists" ? sourceFor<ArtistItem>(url, PAGING) : null);
</script>

<section data-testid="search-all-page">
  <h1>{LABEL[kind]} for "{q.trim()}"</h1>
  <div class="chips" role="group" aria-label="Result type">
    {#each SEARCH_KINDS as k (k)}
      <Chip selected={k === kind} onclick={() => router.replace({ name: "search", kind: k, q })}>
        {LABEL[k]}
      </Chip>
    {/each}
  </div>

  {#snippet none()}Nothing found.{/snippet}

  {#if songs}
    <VirtualTrackList source={songs} label="Songs" empty={none} />
  {:else if albums}
    <VirtualGrid source={albums} label="Albums" empty={none}>
      {#snippet card(album)}<AlbumCard {album} />{/snippet}
    </VirtualGrid>
  {:else if artists}
    <VirtualGrid source={artists} label="Artists" round empty={none}>
      {#snippet card(artist)}<ArtistCard {artist} testid="artist-result" />{/snippet}
    </VirtualGrid>
  {/if}
</section>

<style>
  .chips {
    margin: var(--space-3) 0 var(--space-4);
  }
</style>
