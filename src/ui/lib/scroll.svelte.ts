/** The app has one vertical scroller; lists virtualize against it. */
export const pane = $state<{ el: HTMLElement | null }>({ el: null });

export function scrollToTop() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  pane.el?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}
