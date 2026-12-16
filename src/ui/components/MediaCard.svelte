<script lang="ts">
  import type { IconName } from "../lib/icons";
  import Art from "./Art.svelte";
  import Icon from "./Icon.svelte";

  let {
    href,
    title,
    subtitle = "",
    imageUrl = null,
    round = false,
    dim = false,
    badge = "",
    icon = "note",
    testid,
    onPlay,
  }: {
    href: string;
    title: string;
    subtitle?: string;
    imageUrl?: string | null;
    round?: boolean;
    dim?: boolean;
    /** Short ownership note drawn over the artwork, e.g. "3 owned". */
    badge?: string;
    icon?: IconName;
    testid?: string;
    onPlay?: () => void;
  } = $props();
</script>

<div class="card" class:round>
  <a {href} data-testid={testid}>
    <div class="art">
      <Art url={imageUrl} label={title} {round} {dim} {icon} />
      {#if badge}<span class="badge">{badge}</span>{/if}
    </div>
    <div class="title">{title}</div>
    {#if subtitle}<div class="sub">{subtitle}</div>{/if}
  </a>
  {#if onPlay}
    <button type="button" class="play" aria-label="Play {title}" onclick={onPlay}>
      <Icon name="play" size={24} />
    </button>
  {/if}
</div>

<style>
  .card {
    position: relative;
    min-width: 0;
  }
  a {
    display: block;
    border-radius: var(--radius-sm);
  }
  .art {
    position: relative;
    margin-bottom: var(--space-2);
  }
  .title {
    font-weight: 500;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .sub {
    color: var(--muted);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .round .title,
  .round .sub {
    text-align: center;
  }
  a:hover .title {
    text-decoration: underline;
  }
  .badge {
    position: absolute;
    left: var(--space-2);
    bottom: var(--space-2);
    padding: 2px 8px;
    border-radius: var(--radius);
    background: rgba(0, 0, 0, 0.8);
    color: #fff;
    font-size: var(--fs-xs);
  }
  .play {
    position: absolute;
    right: var(--space-2);
    /* Sits on the bottom edge of the square artwork, whatever the card width. */
    top: calc(100cqw - 48px - var(--space-2));
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.75);
    color: #fff;
    opacity: 0;
    transition:
      opacity var(--fade),
      transform var(--fade);
  }
  .card {
    container-type: inline-size;
  }
  .card:hover .play,
  .play:focus-visible {
    opacity: 1;
  }
  .play:hover {
    transform: scale(1.08);
    background: #000;
  }
  @media (hover: none) {
    .play {
      display: none;
    }
  }
</style>
