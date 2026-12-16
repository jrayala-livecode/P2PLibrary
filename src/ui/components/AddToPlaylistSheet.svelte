<script lang="ts">
  import { api } from "../lib/api";
  import { cached, invalidate } from "../lib/cache.svelte";
  import { plural } from "../lib/format";
  import type { PlaylistSummary, TrackItem } from "../lib/items";
  import { toast } from "../lib/toast.svelte";
  import { ui } from "../lib/ui.svelte";
  import IconButton from "./IconButton.svelte";

  let { tracks }: { tracks: TrackItem[] } = $props();

  let playlists = $state<PlaylistSummary[] | null>(null);
  let name = $state("");
  let sheet: HTMLElement;

  const close = () => (ui.playlistFor = null);

  $effect(() => {
    void cached<PlaylistSummary[]>("/api/playlists").then((list) => (playlists = list));
    sheet.focus();
  });

  const many = $derived(tracks.length > 1);

  async function add(id: string, label: string) {
    try {
      const res = await api<{ added: number; skipped: number }>(`/api/playlists/${id}/tracks`, {
        method: "POST",
        body: JSON.stringify({
          tracks: tracks.map((t) => ({
            recordingMbid: t.recordingMbid,
            releaseMbid: t.releaseMbid,
            title: t.title,
            artistName: t.artistName,
            artistMbid: t.artistMbid,
            durationSec: t.durationSec,
          })),
        }),
      });
      invalidate("/api/playlists", "/api/home");
      if (res.added === 0) toast(`Already in ${label}`);
      else if (!many) toast(`Added to ${label}`);
      else {
        const skipped = res.skipped ? ` (${res.skipped} already there)` : "";
        toast(`Added ${plural(res.added, "song")} to ${label}${skipped}`);
      }
    } catch {
      toast("Could not add to playlist", "error");
    }
    close();
  }

  async function create(e: Event) {
    e.preventDefault();
    const label = name.trim() || "New playlist";
    const pl = await api<{ id: string }>("/api/playlists", {
      method: "POST",
      body: JSON.stringify({ name: label }),
    });
    await add(pl.id, label);
  }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && close()} />

<div class="backdrop" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && close()}>
  <div
    class="sheet"
    role="dialog"
    aria-modal="true"
    aria-label="Add to playlist"
    tabindex="-1"
    data-testid="playlist-sheet"
    bind:this={sheet}
  >
    <header>
      <div>
        <h2>{many ? `Add ${plural(tracks.length, "song")} to playlist` : "Add to playlist"}</h2>
        {#if !many}<p class="muted ellipsis">{tracks[0].title} · {tracks[0].artistName}</p>{/if}
      </div>
      <IconButton icon="close" label="Close" onclick={close} />
    </header>
    <ul>
      {#each playlists ?? [] as p (p.id)}
        <li>
          <button type="button" onclick={() => add(p.id, p.name)}>
            <span class="ellipsis">{p.name}</span>
            <span class="muted">{p.trackCount}</span>
          </button>
        </li>
      {/each}
      {#if playlists?.length === 0}<li class="muted none">No playlists yet.</li>{/if}
    </ul>
    <form onsubmit={create}>
      <input
        class="field"
        type="text"
        placeholder="New playlist name"
        aria-label="New playlist name"
        bind:value={name}
      />
      <button type="submit" class="btn btn-primary">Create</button>
    </form>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: var(--space-3);
    background: rgba(0, 0, 0, 0.7);
  }
  .sheet {
    width: min(420px, 100%);
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    border: 1px solid var(--line);
    outline: none;
  }
  header {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    min-width: 0;
  }
  header > div {
    min-width: 0;
  }
  ul {
    list-style: none;
    margin: var(--space-3) 0;
    padding: 0;
    max-height: 40dvh;
    overflow-y: auto;
  }
  li button {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    height: 44px;
    align-items: center;
    padding: 0 var(--space-2);
    text-align: left;
  }
  li button:hover {
    background: var(--bg-hover);
  }
  .none {
    padding: var(--space-2);
  }
  form {
    display: flex;
    gap: var(--space-2);
  }
  form input {
    flex: 1;
    min-width: 0;
  }
  @media (max-width: 767px) {
    .backdrop {
      place-items: end center;
    }
  }
</style>
