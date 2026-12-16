/**
 * Keeps `set` updated with the distance from the top of the scroll pane's content to `host`,
 * which a virtual list needs when it does not start at the top of its scroller.
 */
export function watchStartMargin(
  host: HTMLElement,
  paneEl: HTMLElement,
  set: (px: number) => void,
): () => void {
  const read = () =>
    set(
      Math.round(
        host.getBoundingClientRect().top - paneEl.getBoundingClientRect().top + paneEl.scrollTop,
      ),
    );
  read();
  const observer = new ResizeObserver(read);
  observer.observe(paneEl);
  if (paneEl.firstElementChild) observer.observe(paneEl.firstElementChild);
  return () => observer.disconnect();
}
