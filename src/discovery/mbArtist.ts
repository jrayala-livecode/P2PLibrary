import { isNotFound, isUnavailable } from "./mbErrors.js";
import type { MbTransport } from "./mbTransport.js";
import type { ArtistDetails } from "./musicbrainz.js";
import { mbYear, recordingHit } from "./mbSearch.js";

const WEEK_MS = 7 * 864e5;
type Bio = { text: string; source: string };

function fallbackBio(artistJson: any): Bio | null {
  return artistJson.disambiguation
    ? { text: artistJson.disambiguation, source: "musicbrainz" }
    : null;
}

/**
 * Wikipedia summary through the artist's Wikidata link; also caches its image name.
 * `settled` is false when a lookup failed, so the caller does not remember "nothing".
 */
async function wikiBio(t: MbTransport, artistJson: any): Promise<{ bio: Bio | null; settled: boolean }> {
  const cacheKey = `artist-bio:${artistJson.id}`;
  const cached = t.cacheGet<{ bio: Bio | null }>(cacheKey);
  if (cached) return { bio: cached.bio, settled: true };

  const wiki = (artistJson.relations ?? []).find((r: any) => r.type === "wikidata");
  const resource = wiki?.url?.resource;
  let bio = fallbackBio(artistJson);
  if (!resource) return { bio, settled: true };
  try {
    const id = String(resource).split("/").pop()!;
    const data = await t.fetchJson(`https://www.wikidata.org/wiki/Special:EntityData/${id}.json`);
    const entity = data?.entities?.[id];
    const image = entity?.claims?.P18?.[0]?.mainsnak?.datavalue?.value ?? null;
    if (image) t.cacheSet(`artist-image-name:${artistJson.id}`, { image }, WEEK_MS);
    const page = entity?.sitelinks?.enwiki?.title;
    if (page) {
      const summary = await t.fetchJson(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page)}`,
      );
      if (summary?.extract) bio = { text: summary.extract, source: "wikipedia" };
    }
  } catch (err) {
    // A missing page is an answer; a busy server is not.
    if (!isNotFound(err)) return { bio, settled: false };
  }
  t.cacheSet(cacheKey, { bio }, WEEK_MS);
  return { bio, settled: true };
}

export function cachedArtistImage(t: MbTransport, artistId: string): string | null {
  return t.cacheGet<{ url?: string | null }>(`artist-image:${artistId}`)?.url ?? null;
}

function artistImage(
  t: MbTransport,
  artistJson: any,
  artistId: string,
  remember: boolean,
): string | null {
  const cached = t.cacheGet<{ url?: string | null }>(`artist-image:${artistId}`);
  if (cached && "url" in cached) return cached.url ?? null;

  const named = t.cacheGet<{ image?: string }>(`artist-image-name:${artistId}`);
  let url: string | null = null;
  if (named?.image) {
    const file = encodeURIComponent(String(named.image).replace(/ /g, "_"));
    url = `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=500`;
  } else {
    const rel = (artistJson.relations ?? []).find((r: any) => r.type === "image" && r.url?.resource);
    url = rel?.url?.resource ?? null;
  }
  if (url || remember) t.cacheSet(`artist-image:${artistId}`, { url }, url ? WEEK_MS : 864e5);
  return url;
}

/** `null` when MusicBrainz could not be asked. */
async function topRecordings(t: MbTransport, mbid: string, artistName: string) {
  try {
    const json = await t.getJson(
      `recording?query=${encodeURIComponent(`arid:${mbid}`)}&fmt=json&limit=50`,
      `artist:top50:${mbid}`,
    );
    const seen = new Set<string>();
    const out: ArtistDetails["topRecordings"] = [];
    for (const raw of json.recordings ?? []) {
      const hit = recordingHit(raw);
      const key = hit.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: hit.id,
        title: hit.title,
        artist: artistName,
        lengthSec: hit.lengthSec,
        releaseMbid: hit.releaseMbid,
        releaseTitle: hit.releaseTitle,
      });
      if (out.length >= 20) break;
    }
    return out;
  } catch (err) {
    if (isUnavailable(err)) return null;
    return [];
  }
}

export async function loadArtist(t: MbTransport, mbid: string): Promise<ArtistDetails> {
  const json = await t.getJson(
    `artist/${mbid}?inc=release-groups+artist-rels+url-rels&fmt=json`,
    `artist:full:${mbid}`,
  );
  const { bio, settled } = await wikiBio(t, json);
  const imageUrl = artistImage(t, json, mbid, settled);
  const top = await topRecordings(t, mbid, json.name);

  const suggested: ArtistDetails["suggestedArtists"] = [];
  const seen = new Set<string>([mbid]);
  for (const rel of json.relations ?? []) {
    const other = rel["target-type"] === "artist" ? rel.artist : null;
    if (!other?.id || seen.has(other.id)) continue;
    seen.add(other.id);
    suggested.push({ id: other.id, name: other.name, imageUrl: cachedArtistImage(t, other.id) });
    if (suggested.length >= 12) break;
  }

  const releaseGroups = (json["release-groups"] ?? [])
    .map((rg: any) => ({
      id: rg.id,
      title: rg.title,
      primaryType: rg["primary-type"] ?? null,
      year: mbYear(rg["first-release-date"]),
    }))
    .sort((a: any, b: any) => (b.year ?? "").localeCompare(a.year ?? ""));

  return {
    id: json.id,
    name: json.name,
    imageUrl,
    bio,
    releaseGroups,
    topRecordings: top ?? [],
    topRecordingsUnavailable: top == null,
    suggestedArtists: suggested,
  };
}
