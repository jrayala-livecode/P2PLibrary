<script lang="ts">
  import { api } from "../lib/api";
  import type { CatalogTrack } from "../lib/types";

  let {
    track,
    onClose,
  }: {
    track: CatalogTrack;
    onClose: () => void;
  } = $props();

  let playlists = $state<Array<{ id: string; name: string }>>([]);
  let name = $state("");
  let msg = $state("");

  async function load() {
    playlists = await api("/api/playlists");
  }

  $effect(() => {
    void load();
  });

  async function add(id: string) {
    await api(`/api/playlists/${id}/tracks`, {
      method: "POST",
      body: JSON.stringify({
        recordingMbid: track.recordingMbid,
        releaseMbid: track.releaseMbid,
        title: track.title,
        artistName: track.artistName,
      }),
    });
    msg = "Added";
    setTimeout(onClose, 400);
  }

  async function create() {
    const pl = await api<{ id: string }>("/api/playlists", {
      method: "POST",
      body: JSON.stringify({ name: name || "New playlist" }),
    });
    await add(pl.id);
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onClose} data-testid="playlist-sheet" role="presentation">
  <div
    class="sheet"
    role="dialog"
    aria-label="Add to playlist"
    tabindex="-1"
    onclick={(e) => e.stopPropagation()}
    onkeydown={(e) => e.stopPropagation()}
  >
    <h3>Add to playlist</h3>
    <p class="sub">{track.title} — {track.artistName}</p>
    <ul>
      {#each playlists as p}
        <li>
          <button type="button" onclick={() => add(p.id)}>{p.name}</button>
        </li>
      {/each}
    </ul>
    <div class="create">
      <input type="text" placeholder="New playlist name" bind:value={name} />
      <button type="button" class="primary" onclick={create}>Create</button>
    </div>
    {#if msg}<p class="ok">{msg}</p>{/if}
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.65);
    display: grid;
    place-items: end center;
    z-index: 40;
    padding: var(--space-4);
  }
  .sheet {
    width: min(28rem, 100%);
    background: var(--bg-elevated);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: var(--space-4);
  }
  h3 {
    margin: 0 0 var(--space-2);
  }
  .sub {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: var(--space-3) 0;
    max-height: 12rem;
    overflow: auto;
  }
  li button {
    width: 100%;
    text-align: left;
    padding: 0.7rem 0.4rem;
    border-bottom: 1px solid var(--line);
  }
  .create {
    display: flex;
    gap: var(--space-2);
  }
  .create input {
    background: var(--bg-highlight);
    border-radius: var(--radius-sm);
    padding: 0.6rem 0.8rem;
  }
  .ok {
    color: var(--accent);
  }
</style>
