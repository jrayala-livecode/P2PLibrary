import { fetchImageBytes } from "./artFetch.js";

type Fetch = typeof fetch;

export type SourceHit = { body: Buffer; contentType: string; source: string };

async function download(
  url: string | null | undefined,
  ua: string,
  fetchFn: Fetch,
  source: string,
): Promise<SourceHit | null> {
  if (!url) return null;
  const img = await fetchImageBytes(url, ua, fetchFn);
  return img ? { ...img, source } : null;
}

/** Cover Art Archive front cover (follows redirect to the real image). */
export async function fromCoverArtArchive(
  kind: "release" | "release-group",
  mbid: string,
  ua: string,
  fetchFn: Fetch,
  size: 250 | 500 = 500,
): Promise<SourceHit | null> {
  return download(
    `https://coverartarchive.org/${kind}/${mbid}/front-${size}`,
    ua,
    fetchFn,
    "caa",
  );
}

type MbArtistHint = {
  name: string | null;
  imageUrl: string | null;
  commonsFile: string | null;
  wikiTitle: string | null;
};

/** MusicBrainz artist + url-rels; also peeks Wikidata P18 when linked. */
export async function mbArtistHint(
  mbid: string,
  ua: string,
  fetchFn: Fetch,
): Promise<MbArtistHint> {
  const empty: MbArtistHint = { name: null, imageUrl: null, commonsFile: null, wikiTitle: null };
  try {
    const res = await fetchFn(
      `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(mbid)}?inc=url-rels&fmt=json`,
      { headers: { "User-Agent": ua, Accept: "application/json" }, signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) return empty;
    const json = (await res.json()) as any;
    const name = typeof json.name === "string" ? json.name : null;
    const rels: any[] = json.relations ?? [];
    const imageRel = rels.find((r) => r.type === "image" && r.url?.resource);
    const imageUrl = imageRel?.url?.resource ?? null;
    const wd = rels.find((r) => r.type === "wikidata")?.url?.resource as string | undefined;
    let commonsFile: string | null = null;
    let wikiTitle: string | null = null;
    if (wd) {
      const id = wd.split("/").pop()!;
      try {
        const wres = await fetchFn(`https://www.wikidata.org/wiki/Special:EntityData/${id}.json`, {
          headers: { "User-Agent": ua, Accept: "application/json" },
          signal: AbortSignal.timeout(10_000),
        });
        if (wres.ok) {
          const data = (await wres.json()) as any;
          const entity = data?.entities?.[id];
          commonsFile = entity?.claims?.P18?.[0]?.mainsnak?.datavalue?.value ?? null;
          wikiTitle = entity?.sitelinks?.enwiki?.title ?? null;
        }
      } catch {
        /* soft */
      }
    }
    return { name, imageUrl, commonsFile, wikiTitle };
  } catch {
    return empty;
  }
}

export function commonsFileUrl(file: string, width = 500): string {
  const enc = encodeURIComponent(String(file).replace(/ /g, "_"));
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${enc}?width=${width}`;
}

export async function fromCommonsFile(
  file: string,
  ua: string,
  fetchFn: Fetch,
): Promise<SourceHit | null> {
  return download(commonsFileUrl(file), ua, fetchFn, "wikimedia");
}

export async function fromWikipediaSummary(
  title: string,
  ua: string,
  fetchFn: Fetch,
): Promise<SourceHit | null> {
  try {
    const res = await fetchFn(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { "User-Agent": ua, Accept: "application/json" }, signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const url = json?.originalimage?.source ?? json?.thumbnail?.source ?? null;
    return download(url, ua, fetchFn, "wikipedia");
  } catch {
    return null;
  }
}

/** iTunes Search (no API key). */
export async function fromItunes(
  term: string,
  entity: "album" | "musicArtist",
  ua: string,
  fetchFn: Fetch,
): Promise<SourceHit | null> {
  try {
    const q = new URL("https://itunes.apple.com/search");
    q.searchParams.set("term", term);
    q.searchParams.set("entity", entity);
    q.searchParams.set("limit", "5");
    const res = await fetchFn(q.toString(), {
      headers: { "User-Agent": ua, Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { results?: Array<Record<string, string>> };
    for (const row of json.results ?? []) {
      const art =
        row.artworkUrl100?.replace("100x100bb", "600x600bb") ??
        row.artworkUrl60?.replace("60x60bb", "600x600bb") ??
        null;
      const hit = await download(art, ua, fetchFn, "itunes");
      if (hit) return hit;
    }
    return null;
  } catch {
    return null;
  }
}
