/** Fields used to build Soulseek search strings. */
export type SearchFields = {
  artist?: string | null;
  album?: string | null;
  title?: string | null;
};

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Drop remaster / feat. / parenthetical clutter that often hurts Soulseek matches. */
export function stripDecorations(title: string): string {
  return clean(
    title
      .replace(/\s*[\[(].*?[\])]/g, " ")
      .replace(/\s+[-–—]\s*(remaster(ed)?|live|edit|mix|version).*$/i, " ")
      .replace(/\s+(feat\.?|ft\.?|featuring)\s+.+$/i, " "),
  );
}

/**
 * Ordered, de-duplicated Soulseek queries from strongest/most specific to looser.
 * Worker walks this list on each `no_candidates`, then wraps and keeps going.
 */
export function buildSearchQueries(fields: SearchFields): string[] {
  const artist = clean(fields.artist);
  const album = clean(fields.album);
  const title = clean(fields.title);
  const bare = title ? stripDecorations(title) : "";

  const raw: string[] = [];
  if (artist && album && title) raw.push(`${artist} ${album} ${title}`);
  if (artist && title) raw.push(`${artist} ${title}`);
  if (artist && album && bare && bare !== title) raw.push(`${artist} ${album} ${bare}`);
  if (artist && bare && bare !== title) raw.push(`${artist} ${bare}`);
  if (album && title) raw.push(`${album} ${title}`);
  if (title) raw.push(title);
  if (bare && bare !== title) raw.push(bare);
  if (artist && album) raw.push(`${artist} ${album}`);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of raw) {
    const key = q.toLowerCase();
    if (!q || seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out.length ? out : [fields.title || fields.artist || "unknown"].map(clean).filter(Boolean);
}

export function queryForAttempt(fields: SearchFields, searchCount: number): string {
  const queries = buildSearchQueries(fields);
  return queries[searchCount % queries.length] ?? queries[0] ?? "unknown";
}
