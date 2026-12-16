<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  let {
    selected = false,
    children,
    ...rest
  }: { selected?: boolean; children: Snippet } & HTMLButtonAttributes = $props();
</script>

<button type="button" class="chip" class:selected aria-pressed={selected} {...rest}>
  {@render children()}
</button>

<style>
  .chip {
    height: 36px;
    padding: 0 12px;
    border-radius: var(--radius-md);
    background: var(--bg-highlight);
    font-weight: 500;
    white-space: nowrap;
    transition: background var(--fade);
  }
  .chip:hover {
    background: rgba(255, 255, 255, 0.2);
  }
  .chip.selected {
    background: #fff;
    color: #030303;
  }
</style>
