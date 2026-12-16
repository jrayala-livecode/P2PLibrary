<script lang="ts">
  import type { Snippet } from "svelte";
  import { percent } from "../lib/downloadText";
  import type { DownloadItem } from "../lib/items";
  import Art from "./Art.svelte";

  let {
    item,
    note,
    tone = "plain",
    action,
  }: {
    item: DownloadItem;
    /** The line under the title: what is happening, or what happened. */
    note: string;
    tone?: "plain" | "bad";
    action?: Snippet;
  } = $props();

  const transferring = $derived(item.status === "downloading");
  const working = $derived(item.status === "searching" || item.status === "validating");
</script>

<li class="row" data-testid="download-row" data-status={item.status}>
  <Art url={item.coverUrl} label={item.albumTitle ?? item.title} size={48} />
  <div class="text">
    <p class="title ellipsis">{item.title}</p>
    <p class="sub ellipsis">{item.artistName}</p>
    <p class="note" class:bad={tone === "bad"} data-testid="download-note">{note}</p>
    {#if transferring || working}
      <div
        class="bar"
        class:busy={working}
        role="progressbar"
        aria-label="Progress of {item.title}"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={transferring ? percent(item.progress) : undefined}
      >
        <span style:width={transferring ? `${percent(item.progress)}%` : "30%"}></span>
      </div>
    {/if}
  </div>
  {#if action}<div class="action">{@render action()}</div>{/if}
</li>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--line);
  }
  .text {
    flex: 1;
    min-width: 0;
  }
  p {
    margin: 0;
  }
  .title {
    font-weight: 500;
  }
  .sub,
  .note {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .note.bad {
    color: var(--danger);
  }
  .bar {
    height: 4px;
    max-width: 420px;
    margin-top: var(--space-2);
    border-radius: var(--radius);
    background: var(--bg-highlight);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    border-radius: var(--radius);
    background: var(--ink);
    transition: width 0.6s ease;
  }
  .bar.busy span {
    animation: slide 1.4s ease-in-out infinite alternate;
  }
  @keyframes slide {
    from {
      transform: translateX(0);
    }
    to {
      transform: translateX(233%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bar.busy span {
      animation: none;
    }
  }
</style>
