<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let {
    id,
    onAlbum,
    onBack,
  }: {
    id: string;
    onAlbum: (id: string) => void;
    onBack: () => void;
  } = $props();

  let name = $state("");
  let groups = $state<Array<{ id: string; title: string; primaryType: string | null }>>([]);

  onMount(async () => {
    const artist = await api<{
      name: string;
      releaseGroups: Array<{ id: string; title: string; primaryType: string | null }>;
    }>(`/api/artists/${id}`);
    name = artist.name;
    groups = artist.releaseGroups;
  });
</script>

<section data-testid="artist-page">
  <button onclick={onBack}>Back</button>
  <h1>{name || "Artist"}</h1>
  <ul>
    {#each groups as g}
      <li>
        <button class="link" onclick={() => onAlbum(g.id)}>
          {g.title}
          {#if g.primaryType}<span class="muted"> · {g.primaryType}</span>{/if}
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  h1 {
    margin: var(--space-4) 0 var(--space-5);
    font-size: var(--fs-lg);
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    padding: var(--space-3) 0;
    border-bottom: 1px solid var(--line);
  }
  .link {
    border: 0;
    background: transparent;
    padding: 0;
    text-align: left;
  }
  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
