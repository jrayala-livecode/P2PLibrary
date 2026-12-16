<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import type { IconName } from "../lib/icons";
  import Icon from "./Icon.svelte";

  let {
    icon,
    label,
    size = 40,
    iconSize = 24,
    active = false,
    filled = false,
    ...rest
  }: {
    icon: IconName;
    label: string;
    size?: number;
    iconSize?: number;
    active?: boolean;
    filled?: boolean;
  } & HTMLButtonAttributes = $props();
</script>

<button
  type="button"
  class="icon-btn"
  class:active
  class:filled
  aria-label={label}
  title={label}
  style:width="{size}px"
  style:height="{size}px"
  {...rest}
>
  <Icon name={icon} size={iconSize} />
</button>

<style>
  .icon-btn {
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    padding: 0;
    border-radius: 50%;
    color: var(--muted);
    transition:
      background var(--fade),
      color var(--fade);
  }
  .icon-btn:hover:not(:disabled) {
    background: var(--bg-hover);
    color: var(--ink);
  }
  .icon-btn.active {
    color: var(--ink);
  }
  .icon-btn.filled {
    background: #fff;
    color: #030303;
  }
  .icon-btn.filled:hover:not(:disabled) {
    background: #d9d9d9;
    color: #030303;
  }
</style>
