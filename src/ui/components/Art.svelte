<script lang="ts">
  import type { IconName } from "../lib/icons";
  import Icon from "./Icon.svelte";

  let {
    url = null,
    label = "",
    size,
    round = false,
    dim = false,
    icon = "note",
    eager = false,
  }: {
    url?: string | null;
    label?: string;
    /** Edge in pixels; omitted, the art fills its container's width. */
    size?: number;
    round?: boolean;
    dim?: boolean;
    icon?: IconName;
    eager?: boolean;
  } = $props();

  let failedUrl = $state<string | null>(null);
  let loadedUrl = $state<string | null>(null);

  /** A stable hue per label stands in for the artwork until it arrives. */
  const hue = $derived([...label].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7));
  const show = $derived(url != null && failedUrl !== url);
</script>

<div
  class="art"
  class:round
  class:dim
  style:width={size ? `${size}px` : "100%"}
  style:--hue={hue}
  aria-hidden="true"
>
  {#if !show || loadedUrl !== url}
    <span class="ph"><Icon name={icon} size={size ? Math.max(16, size * 0.45) : 48} /></span>
  {/if}
  {#if show}
    <img
      src={url}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      class:loaded={loadedUrl === url}
      onload={() => (loadedUrl = url)}
      onerror={() => (failedUrl = url)}
    />
  {/if}
</div>

<style>
  .art {
    position: relative;
    aspect-ratio: 1;
    flex-shrink: 0;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: linear-gradient(
      145deg,
      hsl(var(--hue) 28% 24%),
      hsl(calc(var(--hue) + 40) 30% 12%)
    );
  }
  .round {
    border-radius: 50%;
  }
  .ph {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: rgba(255, 255, 255, 0.35);
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity var(--fade);
  }
  img.loaded {
    opacity: 1;
  }
  .dim img,
  .dim .ph {
    filter: grayscale(0.6) brightness(0.6);
  }
</style>
