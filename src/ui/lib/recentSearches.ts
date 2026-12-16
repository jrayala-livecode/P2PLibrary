const KEY = "p2p.searches";
const MAX = 8;

export function recentSearches(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Newest first. A query replaces the shorter ones it grew out of while being typed. */
export function mergeSearch(list: string[], q: string): string[] {
  const term = q.trim();
  if (term.length < 2) return list;
  const lower = term.toLowerCase();
  const rest = list.filter((old) => !lower.startsWith(old.toLowerCase()));
  return [term, ...rest].slice(0, MAX);
}

export function rememberSearch(q: string) {
  localStorage.setItem(KEY, JSON.stringify(mergeSearch(recentSearches(), q)));
}

export function clearSearches() {
  localStorage.removeItem(KEY);
}
