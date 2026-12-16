<script lang="ts">
  import type { CatalogArtist } from "../lib/types";
  import CoverArt from "./CoverArt.svelte";

  let {
    artist,
    onOpen,
  }: {
    artist: CatalogArtist;
    onOpen: (id: string) => void;
  } = $props();
</script>

<button
  type="button"
  class="card"
  data-testid="artist-result"
  onclick={() => onOpen(artist.artistMbid)}
>
  <CoverArt url={artist.imageUrl} label={artist.name} size="md" round availability="owned" />
  <div class="name">{artist.name}</div>
  <div class="sub">Artist</div>
</button>

<style>
  .card {
    width: 8.5rem;
    text-align: center;
    padding: var(--space-1);
  }
  .name {
    margin-top: var(--space-2);
    font-weight: 500;
  }
  .sub {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
