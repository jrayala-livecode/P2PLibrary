<script lang="ts">
  import { BUSY_TEXT } from "../lib/api";
  import Icon from "./Icon.svelte";

  let {
    busy = true,
    what = "this",
    inline = false,
    onRetry,
  }: {
    /** MusicBrainz could not be reached, as opposed to any other failure. */
    busy?: boolean;
    /** What failed to load, e.g. "songs". */
    what?: string;
    /** A row inside a section instead of a whole-page message. */
    inline?: boolean;
    onRetry: () => void;
  } = $props();
</script>

<div class={inline ? "inline" : "empty-state"} role="alert" data-testid="load-error">
  {#if inline}
    <span>{busy ? BUSY_TEXT : `Could not load ${what}.`}</span>
  {:else}
    <h2>Could not load {what}</h2>
    <p>{busy ? BUSY_TEXT : "Something went wrong."}</p>
  {/if}
  <button type="button" class="btn btn-ghost" data-testid="load-retry" onclick={onRetry}>
    <Icon name="refresh" size={18} /> Retry
  </button>
</div>

<style>
  .inline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    color: var(--muted);
  }
  .empty-state .btn {
    margin-top: var(--space-3);
  }
</style>
