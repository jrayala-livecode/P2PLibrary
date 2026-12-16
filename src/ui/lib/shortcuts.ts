import { playback } from "./playback.svelte";

const SEEK_STEP_SEC = 5;

const isTyping = (el: Element) =>
  el.matches("input, textarea, select, [contenteditable], [role='slider'], [role='menuitem']");

/** Global player keys: Space, Shift+N, Shift+P, Left/Right, M. */
export function onPlayerKey(e: KeyboardEvent) {
  const target = e.target as Element;
  if (e.ctrlKey || e.metaKey || e.altKey || isTyping(target)) return;
  const onControl = target.matches("button, a, [role='row']");
  switch (e.key) {
    case " ":
      if (onControl && !target.matches("[role='row']")) return;
      playback.toggle();
      break;
    case "N":
      if (!e.shiftKey) return;
      playback.next();
      break;
    case "P":
      if (!e.shiftKey) return;
      playback.prev();
      break;
    case "ArrowRight":
      playback.seek(playback.position + SEEK_STEP_SEC);
      break;
    case "ArrowLeft":
      playback.seek(playback.position - SEEK_STEP_SEC);
      break;
    case "m":
    case "M":
      playback.toggleMute();
      break;
    default:
      return;
  }
  e.preventDefault();
}
