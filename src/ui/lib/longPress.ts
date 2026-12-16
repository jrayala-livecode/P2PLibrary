const HOLD_MS = 450;
const SLOP_PX = 10;

/**
 * Svelte action: calls `onHold` when a finger rests on the node, and swallows the click and
 * the context menu that the same touch would otherwise produce. Mouse input is left alone.
 */
export function longPress(node: HTMLElement, onHold: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start = { x: 0, y: 0 };
  let held = false;
  let touching = false;

  const cancel = () => clearTimeout(timer);

  function down(e: PointerEvent) {
    touching = e.pointerType === "touch";
    held = false;
    if (!touching) return;
    start = { x: e.clientX, y: e.clientY };
    cancel();
    timer = setTimeout(() => {
      held = true;
      onHold();
    }, HOLD_MS);
  }

  function move(e: PointerEvent) {
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP_PX) cancel();
  }

  function click(e: MouseEvent) {
    if (!held) return;
    held = false;
    e.preventDefault();
    e.stopPropagation();
  }

  function menu(e: MouseEvent) {
    if (!touching) return;
    e.preventDefault();
    e.stopPropagation();
  }

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", cancel);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("click", click, true);
  node.addEventListener("contextmenu", menu, true);
  return {
    update(next: () => void) {
      onHold = next;
    },
    destroy() {
      cancel();
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", cancel);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("click", click, true);
      node.removeEventListener("contextmenu", menu, true);
    },
  };
}
