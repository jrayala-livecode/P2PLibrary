<script lang="ts">
  import { onMount, untrack, type Snippet } from "svelte";
  import { router } from "../lib/router.svelte";
  import { pane } from "../lib/scroll.svelte";

  let { children }: { children: Snippet } = $props();

  const RESTORE_TIMEOUT_MS = 4000;
  const saved = new Map<string, number>();
  let el: HTMLElement;
  let restoring = false;
  let frame = 0;

  function stopRestore() {
    restoring = false;
    cancelAnimationFrame(frame);
  }

  /** Content arrives asynchronously, so wait until the pane is tall enough to hold the offset. */
  function restore(target: number) {
    stopRestore();
    restoring = true;
    const started = performance.now();
    const step = () => {
      if (!restoring) return;
      const reachable = el.scrollHeight - el.clientHeight;
      if (reachable >= target || performance.now() - started > RESTORE_TIMEOUT_MS) {
        el.scrollTop = Math.min(target, reachable);
        restoring = false;
        return;
      }
      frame = requestAnimationFrame(step);
    };
    step();
  }

  onMount(() => {
    pane.el = el;
    const off = router.onLeave((key) => saved.set(key, el.scrollTop));
    return () => {
      off();
      stopRestore();
      pane.el = null;
    };
  });

  $effect(() => {
    const key = router.key;
    untrack(() => {
      const target = router.lastNav === "pop" ? (saved.get(key) ?? 0) : 0;
      if (target > 0) restore(target);
      else {
        stopRestore();
        el.scrollTop = 0;
      }
    });
  });
</script>

<div
  class="pane"
  data-testid="scroll-pane"
  bind:this={el}
  onwheel={stopRestore}
  ontouchstart={stopRestore}
  onpointerdown={stopRestore}
  onkeydown={stopRestore}
  role="presentation"
>
  {@render children()}
</div>

<style>
  .pane {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    /* The virtual lists place rows themselves; browser scroll anchoring fights them. */
    overflow-anchor: none;
    scrollbar-gutter: stable;
  }
</style>
