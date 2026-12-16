<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import { invalidate } from "../lib/cache.svelte";
  import { toast } from "../lib/toast.svelte";

  type ReviewItem = {
    id: number;
    title: string | null;
    artist: string | null;
    reason: string;
    suggested_mbid: string | null;
  };

  let items = $state<ReviewItem[] | null>(null);

  async function load() {
    items = await api("/api/review");
  }

  onMount(load);

  async function confirm(item: ReviewItem) {
    try {
      await api(`/api/review/${item.id}/confirm`, {
        method: "POST",
        body: JSON.stringify({ recordingMbid: item.suggested_mbid }),
      });
      invalidate("/api/library", "/api/home");
    } catch {
      toast("Could not confirm this file", "error");
    }
    await load();
  }

  async function discard(item: ReviewItem) {
    await api(`/api/review/${item.id}/discard`, { method: "POST" });
    await load();
  }
</script>

<section data-testid="review-page">
  <h1>Needs review</h1>
  <p class="muted lead">Downloads that could not be matched with confidence wait here.</p>
  {#if items?.length === 0}
    <div class="empty-state"><h2>Nothing waiting</h2><p>Every download matched its recording.</p></div>
  {/if}
  <ul>
    {#each items ?? [] as item (item.id)}
      <li>
        <div class="what">
          <div class="title ellipsis">{item.title ?? "Unknown title"}</div>
          <div class="muted ellipsis">{item.artist ?? "Unknown artist"} · {item.reason}</div>
        </div>
        <button type="button" class="btn btn-primary" onclick={() => confirm(item)}>Confirm</button>
        <button type="button" class="btn btn-ghost" onclick={() => discard(item)}>Discard</button>
      </li>
    {/each}
  </ul>
</section>

<style>
  .lead {
    margin: var(--space-2) 0 var(--space-4);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 64px;
    border-bottom: 1px solid var(--line);
  }
  .what {
    flex: 1;
    min-width: 0;
  }
  .title {
    font-weight: 500;
  }
</style>
