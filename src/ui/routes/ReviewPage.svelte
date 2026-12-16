<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let items = $state<
    Array<{
      id: number;
      title: string | null;
      artist: string | null;
      reason: string;
      suggested_mbid: string | null;
    }>
  >([]);

  async function load() {
    items = await api("/api/review");
  }

  onMount(load);

  async function confirm(id: number, mbid: string | null) {
    await api(`/api/review/${id}/confirm`, {
      method: "POST",
      body: JSON.stringify({ recordingMbid: mbid }),
    });
    await load();
  }

  async function discard(id: number) {
    await api(`/api/review/${id}/discard`, { method: "POST" });
    await load();
  }
</script>

<section data-testid="review-page">
  <h1>Needs review</h1>
  {#if items.length === 0}
    <p class="muted">Nothing waiting.</p>
  {/if}
  <ul>
    {#each items as item}
      <li>
        <div>{item.title ?? "Unknown"} · {item.artist}</div>
        <div class="muted">{item.reason}</div>
        <div class="actions">
          <button class="primary" onclick={() => confirm(item.id, item.suggested_mbid)}>Confirm</button>
          <button onclick={() => discard(item.id)}>Discard</button>
        </div>
      </li>
    {/each}
  </ul>
</section>

<style>
  h1 {
    font-size: var(--fs-lg);
    margin: 0 0 var(--space-5);
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    padding: var(--space-4) 0;
    border-bottom: 1px solid var(--line);
  }
  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .actions {
    margin-top: var(--space-2);
    display: flex;
    gap: var(--space-2);
  }
</style>
