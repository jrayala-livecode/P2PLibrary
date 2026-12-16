<script lang="ts">
  import type { IncompleteReason } from "../lib/items";
  import Icon from "./Icon.svelte";

  /** Says why an album lists only the songs in the library. */
  let { reason, onRetry }: { reason: IncompleteReason | null; onRetry: () => void } = $props();

  const NOTES: Record<IncompleteReason, string> = {
    busy: "Full tracklist unavailable: MusicBrainz is busy. Showing your songs only.",
    loading: "Loading full tracklist…",
    unknown: "MusicBrainz does not know this release, so only your songs are listed.",
    untagged: "These files carry no release id, so only your songs are listed.",
  };
</script>

{#if reason}
  <div
    class="note"
    role={reason === "busy" ? "alert" : "status"}
    data-testid="album-incomplete"
    data-reason={reason}
  >
    <span>{NOTES[reason]}</span>
    {#if reason === "busy"}
      <button type="button" class="btn btn-ghost" data-testid="load-retry" onclick={onRetry}>
        <Icon name="refresh" size={18} /> Retry
      </button>
    {/if}
  </div>
{/if}

<style>
  .note {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    color: var(--muted);
  }
</style>
