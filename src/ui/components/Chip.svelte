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
