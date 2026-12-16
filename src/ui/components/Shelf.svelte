<script lang="ts">
  import type { Snippet } from "svelte";
  import IconButton from "./IconButton.svelte";

  let {
    title,
    moreHref,
    testid,
    children,
  }: { title: string; moreHref?: string; testid?: string; children: Snippet } = $props();

  let track: HTMLElement;
  let atStart = $state(true);
  let atEnd = $state(true);

  function measure() {
    atStart = track.scrollLeft <= 1;
    atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
  }

  /** One step is almost a full view, so the last visible card stays in sight. */
  function step(dir: -1 | 1) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: reduce ? "auto" : "smooth" });
  }

  $effect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    for (const child of track.children) observer.observe(child);
    return () => observer.disconnect();
  });
</script>

<section class="shelf" data-testid={testid}>
  <header>
    <h2>{title}</h2>
    <div class="tools">
      {#if moreHref}<a class="btn btn-ghost more" href={moreHref}>More</a>{/if}
      <IconButton
        icon="chevronLeft"
        label="Scroll {title} back"
        size={36}
        disabled={atStart}
        onclick={() => step(-1)}
      />
      <IconButton
        icon="chevronRight"
        label="Scroll {title} forward"
        size={36}
        disabled={atEnd}
        onclick={() => step(1)}
      />
    </div>
  </header>
  <div class="track" bind:this={track} onscroll={measure}>
    {@render children()}
  </div>
</section>

<style>
  .shelf {
    margin-top: var(--space-5);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .tools {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .more {
    height: 32px;
    font-size: var(--fs-sm);
  }
  .track {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: var(--card-w);
    gap: var(--space-4);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding: 2px;
  }
  .track::-webkit-scrollbar {
    display: none;
  }
</style>
