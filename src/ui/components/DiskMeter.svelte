<script lang="ts">
  import { diskLevel } from "../lib/downloadText";
  import { bytes } from "../lib/format";
  import type { DiskSpace } from "../lib/items";

  let { disk }: { disk: DiskSpace | null } = $props();

  const level = $derived(disk ? diskLevel(disk.freeBytes, disk.totalBytes) : "ok");
  const used = $derived(disk && disk.totalBytes ? 1 - disk.freeBytes / disk.totalBytes : 0);
  const NOTE = { ok: "", low: "Getting low", full: "Almost full: downloads may fail" } as const;
</script>

<div class="tile" data-testid="disk-space" data-level={level}>
  <p class="label">Disk space</p>
  {#if disk}
    <p class="big"><span data-testid="disk-free">{bytes(disk.freeBytes)}</span> free</p>
    <div
      class="bar"
      role="meter"
      aria-label="Disk space used"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(used * 100)}
    >
      <span style:width="{Math.round(used * 100)}%"></span>
    </div>
    <p class="sub">
      {Math.round(used * 100)}% of {bytes(disk.totalBytes)} used{#if NOTE[level]}
        · <strong>{NOTE[level]}</strong>{/if}
    </p>
  {:else}
    <p class="big">Unknown</p>
    <p class="sub">The music folder could not be read.</p>
  {/if}
</div>

<style>
  .bar {
    height: 6px;
    margin: var(--space-2) 0;
    border-radius: var(--radius);
    background: var(--bg-highlight);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    border-radius: var(--radius);
    background: var(--ok);
  }
  [data-level="low"] .bar span {
    background: #ffcc66;
  }
  [data-level="full"] .bar span {
    background: var(--danger);
  }
  [data-level="low"] strong {
    color: #ffcc66;
  }
  [data-level="full"] strong {
    color: var(--danger);
  }
</style>
