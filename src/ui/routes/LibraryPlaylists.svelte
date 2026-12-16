<script lang="ts">
  import { api } from "../lib/api";
  import { cached, cacheEpoch, invalidate } from "../lib/cache.svelte";
  import type { PlaylistSummary } from "../lib/items";
  import { router } from "../lib/router.svelte";
  import { toast } from "../lib/toast.svelte";
  import PlaylistCard from "../components/PlaylistCard.svelte";

  let { q }: { q: string } = $props();

  let playlists = $state<PlaylistSummary[] | null>(null);
  let name = $state("");

  $effect(() => {
    cacheEpoch();
    void cached<PlaylistSummary[]>("/api/playlists").then((list) => (playlists = list));
  });

  const shown = $derived(
    (playlists ?? []).filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())),
  );

  async function create(e: Event) {
    e.preventDefault();
    try {
      const pl = await api<{ id: string }>("/api/playlists", {
        method: "POST",
        body: JSON.stringify({ name: name.trim() || "New playlist" }),
      });
      invalidate("/api/playlists", "/api/home");
      router.navigate({ name: "playlist", id: pl.id });
    } catch {
      toast("Could not create the playlist", "error");
    }
  }
</script>

<form class="create" onsubmit={create}>
  <input
    class="field"
    type="text"
    placeholder="New playlist name"
    aria-label="New playlist name"
    data-testid="new-playlist-name"
    bind:value={name}
  />
  <button type="submit" class="btn btn-primary" data-testid="create-playlist">Create playlist</button>
</form>

{#if playlists && shown.length === 0}
  <p class="muted none">
    {q ? `No playlist matches "${q}".` : "No playlists yet. Name one above to start."}
  </p>
{:else}
  <div class="grid" data-testid="playlist-grid">
    {#each shown as playlist (playlist.id)}<PlaylistCard {playlist} />{/each}
  </div>
{/if}

<style>
  .create {
    display: flex;
    gap: var(--space-2);
    max-width: 480px;
    margin-bottom: var(--space-4);
  }
  .create input {
    flex: 1;
    min-width: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--card-w), 1fr));
    gap: var(--space-4);
  }
  .none {
    padding: var(--space-4) 0;
  }
</style>
