import type { MbTransport } from "./mbTransport.js";
import type {
  MbArtistHit,
  MbPage,
  MbPageOpts,
  MbRecordingHit,
  MbReleaseGroupHit,
} from "./musicbrainz.js";

const MAX_TOTAL = 1000;
const SEARCH_TTL_MS = 6 * 3600e3;

function window(opts: MbPageOpts = {}) {
  return {
    offset: Math.max(0, opts.offset ?? 0),
    limit: Math.max(1, Math.min(100, opts.limit ?? 25)),
  };
}

async function searchEntity(
  t: MbTransport,
  entity: "recording" | "artist" | "release-group",
  query: string,
  opts?: MbPageOpts,
): Promise<{ json: any; offset: number }> {
  const q = query.trim();
  const { offset, limit } = window(opts);
  const json = await t.getJson(
    `${entity}?query=${encodeURIComponent(q)}&fmt=json&limit=${limit}&offset=${offset}`,
    `search:${entity}:${q.toLowerCase()}:${offset}:${limit}`,
    SEARCH_TTL_MS,
  );
  return { json, offset };
}

const total = (json: any) => Math.min(MAX_TOTAL, Number(json.count ?? 0));
const credit = (entity: any) => entity["artist-credit"]?.[0];
const year = (date: unknown) => (typeof date === "string" && date.length >= 4 ? date.slice(0, 4) : null);

export function recordingHit(r: any): MbRecordingHit {
  return {
    id: r.id,
    title: r.title,
    artist: credit(r)?.name ?? "Unknown",
    artistMbid: credit(r)?.artist?.id ?? null,
    lengthSec: r.length != null ? Math.round(r.length / 1000) : null,
    score: r.score ?? 0,
    releaseMbid: r.releases?.[0]?.id ?? null,
    releaseTitle: r.releases?.[0]?.title ?? null,
  };
}

export async function searchRecordings(
  t: MbTransport,
  query: string,
  opts?: MbPageOpts,
): Promise<MbPage<MbRecordingHit>> {
  const { json, offset } = await searchEntity(t, "recording", query, opts);
  return { total: total(json), offset, items: (json.recordings ?? []).map(recordingHit) };
}

export async function searchArtists(
  t: MbTransport,
  query: string,
  opts?: MbPageOpts,
): Promise<MbPage<MbArtistHit>> {
  const { json, offset } = await searchEntity(t, "artist", query, opts);
  return {
    total: total(json),
    offset,
    items: (json.artists ?? []).map((a: any) => ({
      id: a.id,
      name: a.name,
      score: a.score ?? 0,
      disambiguation: a.disambiguation ?? null,
    })),
  };
}

export async function searchReleaseGroups(
  t: MbTransport,
  query: string,
  opts?: MbPageOpts,
): Promise<MbPage<MbReleaseGroupHit>> {
  const { json, offset } = await searchEntity(t, "release-group", query, opts);
  return {
    total: total(json),
    offset,
    items: (json["release-groups"] ?? []).map((rg: any) => ({
      id: rg.id,
      title: rg.title,
      artist: credit(rg)?.name ?? "Unknown",
      artistMbid: credit(rg)?.artist?.id ?? null,
      primaryType: rg["primary-type"] ?? null,
      year: year(rg["first-release-date"]),
      score: rg.score ?? 0,
    })),
  };
}

export { year as mbYear };
