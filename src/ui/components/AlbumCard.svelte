<script lang="ts">
  import type { CatalogAlbum } from "../lib/types";
  import CoverArt from "./CoverArt.svelte";

  let {
    album,
    onOpen,
  }: {
    album: CatalogAlbum;
    onOpen: (id: string) => void;
  } = $props();

  const id = $derived((album as { key?: string }).key || album.releaseMbid || album.releaseGroupMbid);
</script>

<button
  type="button"
  class="card"
  data-availability={album.availability}
  onclick={() => onOpen(id)}
>
  <CoverArt
    url={album.coverUrl}
    label={album.title}
    size="lg"
    availability={album.availability === "missing" ? "missing" : "owned"}
  />
  <div class="title">{album.title}</div>
  <div class="sub">{album.artistName}</div>
  {#if album.trackCount}
    <div class="sub">{album.ownedCount ?? 0}/{album.trackCount}</div>
  {/if}
</button>

<style>
  .card {
    width: 10.5rem;
    text-align: left;
    padding: 0;
  }
  .title {
    margin-top: var(--space-2);
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .card[data-availability="missing"] .title {
    color: var(--muted-deep);
  }
</style>
