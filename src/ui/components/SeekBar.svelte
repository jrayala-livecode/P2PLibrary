<script lang="ts">
  import { clock } from "../lib/format";
  import { playback } from "../lib/playback.svelte";

  const KEY_STEP_SEC = 5;

  let el: HTMLElement;
  let dragging = $state(false);
  let dragSec = $state(0);
  let hover = $state<{ x: number; sec: number } | null>(null);

  const enabled = $derived(playback.status === "ready" && playback.duration > 0);
  const shown = $derived(dragging ? dragSec : playback.position);
  const fraction = $derived(playback.duration > 0 ? Math.min(1, shown / playback.duration) : 0);

  function at(e: PointerEvent) {
    const box = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(box.width, e.clientX - box.left));
    return { x, sec: (x / box.width) * playback.duration };
  }

  function onDown(e: PointerEvent) {
    if (!enabled) return;
    el.setPointerCapture(e.pointerId);
    dragging = true;
    dragSec = at(e).sec;
  }

  function onMove(e: PointerEvent) {
    if (!enabled) return;
    hover = at(e);
    if (dragging) dragSec = hover.sec;
  }

  function onUp() {
    if (!dragging) return;
    dragging = false;
    playback.seek(dragSec);
  }

  function onKey(e: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowRight: playback.position + KEY_STEP_SEC,
      ArrowLeft: playback.position - KEY_STEP_SEC,
      Home: 0,
      End: playback.duration,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    playback.seek(moves[e.key]);
  }
</script>

<div
  class="seek"
  class:enabled
  class:dragging
  bind:this={el}
  role="slider"
  tabindex="0"
  aria-label="Seek"
  aria-valuemin={0}
  aria-valuemax={Math.round(playback.duration)}
  aria-valuenow={Math.round(shown)}
  aria-valuetext="{clock(shown)} of {clock(playback.duration)}"
  aria-disabled={!enabled}
  data-testid="seek-bar"
  onpointerdown={onDown}
  onpointermove={onMove}
  onpointerup={onUp}
  onpointercancel={onUp}
  onpointerleave={() => (hover = null)}
  onkeydown={onKey}
>
  <div class="rail"><div class="fill" style:width="{fraction * 100}%"></div></div>
  <div class="thumb" style:left="{fraction * 100}%"></div>
  {#if hover && enabled}
    <span class="tip" style:left="{hover.x}px">{clock(hover.sec)}</span>
  {/if}
</div>

<style>
  .seek {
    position: absolute;
    left: 0;
    right: 0;
    top: -7px;
    height: 16px;
    z-index: 2;
    touch-action: none;
  }
  .seek.enabled {
    cursor: pointer;
  }
  .rail {
    position: absolute;
    left: 0;
    right: 0;
    top: 6px;
    height: 3px;
    background: rgba(255, 255, 255, 0.2);
    transition:
      height var(--fade),
      top var(--fade);
  }
  .fill {
    height: 100%;
    background: var(--accent);
  }
  .thumb {
    position: absolute;
    top: 2px;
    width: 12px;
    height: 12px;
    margin-left: -6px;
    border-radius: 50%;
    background: var(--accent);
    opacity: 0;
    transition: opacity var(--fade);
  }
  .seek.enabled:hover .rail,
  .seek.dragging .rail {
    top: 5px;
    height: 5px;
  }
  .seek.enabled:hover .thumb,
  .seek.dragging .thumb,
  .seek:focus-visible .thumb {
    opacity: 1;
  }
  .tip {
    position: absolute;
    bottom: 18px;
    transform: translateX(-50%);
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    background: #282828;
    font-size: var(--fs-xs);
    pointer-events: none;
  }
</style>
