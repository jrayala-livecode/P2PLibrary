import {
  canGoBack,
  canGoForward,
  newKey,
  nextMax,
  pushedEntry,
  readEntry,
  type Entry,
} from "./historyState";
import { formatRoute, parseHref, parseRoute, type Route } from "./routes";

export type NavKind = "load" | "push" | "pop" | "replace";

const MAX_KEY = "p2p.nav.max";

let entry = $state.raw<Entry>({ key: "", idx: 0 });
let route = $state.raw<Route>({ name: "home" });
let max = $state(0);
let lastNav: NavKind = "load";
const leaveHooks = new Set<(key: string) => void>();

const here = () => parseRoute(location.pathname, location.search);

function setMax(value: number) {
  max = value;
  sessionStorage.setItem(MAX_KEY, String(value));
}

function leave() {
  for (const hook of leaveHooks) hook(entry.key);
}

function navigate(to: Route | string) {
  const next = typeof to === "string" ? parseHref(to) : to;
  const url = formatRoute(next);
  if (url === location.pathname + location.search) return;
  leave();
  const pushed = pushedEntry(entry);
  history.pushState(pushed, "", url);
  lastNav = "push";
  setMax(nextMax("push", pushed, max));
  route = next;
  entry = pushed;
}

/** Same history entry, new URL: for query, tab and sort changes. */
function replace(to: Route) {
  history.replaceState(entry, "", formatRoute(to));
  lastNav = "replace";
  route = to;
}

function onPopState(e: PopStateEvent) {
  leave();
  const popped = readEntry(e.state) ?? { key: newKey(), idx: 0 };
  lastNav = "pop";
  setMax(nextMax("pop", popped, max));
  route = here();
  entry = popped;
}

function onLinkClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
  if (a.pathname.startsWith("/api/")) return;
  e.preventDefault();
  navigate(a.pathname + a.search);
}

function start() {
  history.scrollRestoration = "manual";
  const existing = readEntry(history.state);
  entry = existing ?? { key: newKey(), idx: 0 };
  if (!existing) history.replaceState(entry, "", location.href);
  route = here();
  max = Math.max(entry.idx, existing ? Number(sessionStorage.getItem(MAX_KEY) ?? 0) : 0);
  window.addEventListener("popstate", onPopState);
  document.addEventListener("click", onLinkClick);
}

export const router = {
  get route() {
    return route;
  },
  /** Identity of the current history entry; changes on push and pop, not on replace. */
  get key() {
    return entry.key;
  },
  get canBack() {
    return canGoBack(entry);
  },
  get canForward() {
    return canGoForward(entry, max);
  },
  get lastNav() {
    return lastNav;
  },
  start,
  navigate,
  replace,
  back: () => history.back(),
  forward: () => history.forward(),
  /** Called with the entry key just before the router moves away from it. */
  onLeave(hook: (key: string) => void) {
    leaveHooks.add(hook);
    return () => leaveHooks.delete(hook);
  },
};
