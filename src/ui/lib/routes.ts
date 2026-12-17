export type LibraryTab = "playlists" | "songs" | "albums" | "artists";
export type SearchKind = "songs" | "albums" | "artists";
export type AlbumSource = "release" | "release-group" | "library";
export type Section = "home" | "explore" | "library" | "downloads" | "review" | "settings";

export type Route =
  | { name: "home" }
  | { name: "explore"; q: string }
  | { name: "search"; kind: SearchKind; q: string }
  | { name: "library"; tab: LibraryTab; sort: string; q: string }
  | { name: "artist"; id: string }
  | { name: "album"; id: string; source: AlbumSource }
  | { name: "song"; id: string }
  | { name: "playlist"; id: string }
  | { name: "downloads" }
  | { name: "review" }
  | { name: "settings" };

export const LIBRARY_TABS: LibraryTab[] = ["playlists", "songs", "albums", "artists"];
export const SEARCH_KINDS: SearchKind[] = ["songs", "albums", "artists"];
export const DEFAULT_SORT = "added";

const pick = <T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T =>
  allowed.includes(raw as T) ? (raw as T) : fallback;

const seg = (s: string) => encodeURIComponent(s);

function query(params: Record<string, string>): string {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) out.set(k, v);
  const text = out.toString();
  return text ? `?${text}` : "";
}

export function parseRoute(pathname: string, search = ""): Route {
  const params = new URLSearchParams(search);
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const [head, a, b] = parts;
  const q = params.get("q") ?? "";
  switch (head) {
    case "explore":
      return { name: "explore", q };
    case "search":
      return { name: "search", kind: pick(a ?? null, SEARCH_KINDS, "songs"), q };
    case "library":
      if (a === "album" && b) return { name: "album", id: b, source: "library" };
      return {
        name: "library",
        tab: pick(params.get("tab"), LIBRARY_TABS, "playlists"),
        sort: params.get("sort") || DEFAULT_SORT,
        q,
      };
    case "artist":
      return a ? { name: "artist", id: a } : { name: "home" };
    case "album":
      if (a === "rg" && b) return { name: "album", id: b, source: "release-group" };
      return a ? { name: "album", id: a, source: "release" } : { name: "home" };
    case "song":
      return a ? { name: "song", id: a } : { name: "home" };
    case "playlist":
      return a ? { name: "playlist", id: a } : { name: "home" };
    case "downloads":
      return { name: "downloads" };
    case "review":
      return { name: "review" };
    case "settings":
      return { name: "settings" };
    default:
      return { name: "home" };
  }
}

export function formatRoute(r: Route): string {
  switch (r.name) {
    case "home":
      return "/";
    case "explore":
      return `/explore${query({ q: r.q })}`;
    case "search":
      return `/search/${r.kind}${query({ q: r.q })}`;
    case "library":
      return `/library${query({
        tab: r.tab === "playlists" ? "" : r.tab,
        sort: r.sort === DEFAULT_SORT ? "" : r.sort,
        q: r.q,
      })}`;
    case "artist":
      return `/artist/${seg(r.id)}`;
    case "album":
      if (r.source === "library") return `/library/album/${seg(r.id)}`;
      return r.source === "release-group" ? `/album/rg/${seg(r.id)}` : `/album/${seg(r.id)}`;
    case "song":
      return `/song/${seg(r.id)}`;
    case "playlist":
      return `/playlist/${seg(r.id)}`;
    default:
      return `/${r.name}`;
  }
}

/** Which rail item is lit for a route. */
export function sectionOf(r: Route): Section {
  switch (r.name) {
    case "home":
    case "downloads":
    case "review":
    case "settings":
    case "library":
      return r.name;
    case "playlist":
      return "library";
    case "album":
      return r.source === "library" ? "library" : "explore";
    case "song":
      return "explore";
    default:
      return "explore";
  }
}

export const hrefFor = formatRoute;

export function parseHref(href: string): Route {
  const i = href.indexOf("?");
  return i < 0 ? parseRoute(href) : parseRoute(href.slice(0, i), href.slice(i));
}
