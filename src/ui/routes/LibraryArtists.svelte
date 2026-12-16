<script lang="ts">
  import { cached, cacheEpoch } from "../lib/cache.svelte";
  import { plural } from "../lib/format";
  import type { ArtistItem } from "../lib/items";
  import { sourceFor } from "../lib/pagedSource.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";

  type Letter = { letter: string; offset: number };

  let { q }: { q: string } = $props();

  let letters = $state<Letter[]>([]);
  let grid = $state<{ scrollToItem: (index: number) => void }>();

  const source = $derived(
    sourceFor<ArtistItem>(`/api/library/artists${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  );

  $effect(() => {
    cacheEpoch();
    void cached<Letter[]>("/api/library/artists/letters").then((list) => (letters = list));
  });
</script>

<div class="summary">
  <span class="muted" data-testid="library-count">
    {source.total == null ? "Loading" : plural(source.total, "artist")}
  </span>
</div>

<!-- The jump bar indexes the unfiltered list, so it hides while a filter is on. -->
{#if !q && letters.length > 1}
  <nav class="jump" aria-label="Jump to letter" data-testid="jump-bar">
    {#each letters as l (l.letter)}
      <button
        type="button"
        data-testid="jump-{l.letter}"
        aria-label="Jump to {l.letter}"
        onclick={() => grid?.scrollToItem(l.offset)}>{l.letter}</button
      >
    {/each}
  </nav>
{/if}

{#key source}
  <VirtualGrid bind:this={grid} {source} label="Artists" round>
    {#snippet card(artist)}<ArtistCard {artist} />{/snippet}
    {#snippet empty()}{q ? `No artist matches "${q}".` : "No artists yet."}{/snippet}
  </VirtualGrid>
{/key}

<style>
  .summary {
    display: flex;
    align-items: center;
    min-height: 36px;
    margin-bottom: var(--space-2);
  }
  .jump {
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    margin-bottom: var(--space-3);
    padding: var(--space-2) 0;
    background: var(--bg);
  }
  .jump button {
    min-width: 28px;
    height: 28px;
    padding: 0 6px;
    border-radius: var(--radius-sm);
    color: var(--muted);
    font-weight: 500;
  }
  .jump button:hover {
    background: var(--bg-hover);
    color: var(--ink);
  }
</style>
