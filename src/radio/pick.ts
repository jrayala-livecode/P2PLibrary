export type RadioMode = "exploratory" | "basic" | "conservative";

export const RADIO_MODES: RadioMode[] = ["exploratory", "basic", "conservative"];

export const isRadioMode = (value: string): value is RadioMode =>
  RADIO_MODES.includes(value as RadioMode);

export type PickTrack = {
  recordingMbid: string;
  title: string;
  artistName: string;
  artistMbid: string | null;
  releaseMbid: string | null;
  albumTitle: string | null;
  durationSec: number | null;
  tags: string[];
  listeners: number | null;
  ownedCount: number;
};

export function tagOverlap(seed: string[], tags: string[]): number {
  if (seed.length === 0 || tags.length === 0) return 0;
  const want = new Set(seed);
  return tags.filter((t) => want.has(t)).length;
}

function artistKey(track: PickTrack): string {
  return (track.artistMbid || track.artistName).toLowerCase();
}

function matches(mode: RadioMode, seed: string[], track: PickTrack): boolean {
  if (seed.length === 0) return true;
  const overlap = tagOverlap(seed, track.tags);
  if (mode === "conservative") return overlap >= Math.min(2, seed.length);
  return overlap >= 1;
}

function score(mode: RadioMode, seed: string[], track: PickTrack): number {
  const overlap = tagOverlap(seed, track.tags);
  if (mode === "exploratory") {
    const known = track.listeners ?? track.ownedCount * 1000;
    return overlap * 10 - Math.log10(known + 1);
  }
  if (mode === "conservative") return overlap * 10 + Math.min(track.ownedCount, 5);
  return overlap * 10;
}

/** Owned songs for the body. Neighbors differ by artist when the pool allows it. */
export function pickOwned(
  mode: RadioMode,
  seedTags: string[],
  pool: PickTrack[],
  opts: { count: number; used: Set<string>; lastArtist: string | null },
): PickTrack[] {
  const ranked = pool
    .filter((t) => !opts.used.has(t.recordingMbid) && matches(mode, seedTags, t))
    .sort((a, b) => score(mode, seedTags, b) - score(mode, seedTags, a));
  const fallback = pool.filter((t) => !opts.used.has(t.recordingMbid));
  const source = ranked.length > 0 ? ranked : fallback;
  const out: PickTrack[] = [];
  let last = opts.lastArtist?.toLowerCase() ?? null;
  const taken = new Set(opts.used);

  while (out.length < opts.count) {
    const next =
      source.find((t) => !taken.has(t.recordingMbid) && artistKey(t) !== last) ??
      source.find((t) => !taken.has(t.recordingMbid));
    if (!next) break;
    out.push(next);
    taken.add(next.recordingMbid);
    last = artistKey(next);
  }
  return out;
}

/** One song that is not on disk. Conservative mode never asks for one. */
export function pickDownload(
  mode: RadioMode,
  seedTags: string[],
  pool: PickTrack[],
  opts: { used: Set<string>; lastArtist: string | null },
): PickTrack | null {
  if (mode === "conservative") return null;
  const open = pool.filter((t) => !opts.used.has(t.recordingMbid));
  const fitted = open.filter((t) => matches(mode, seedTags, t));
  const source = fitted.length > 0 ? fitted : open;
  const spaced = source.filter((t) => artistKey(t) !== opts.lastArtist?.toLowerCase());
  const ranked = (spaced.length > 0 ? spaced : source).sort(
    (a, b) => score(mode, seedTags, b) - score(mode, seedTags, a),
  );
  return ranked[0] ?? null;
}

/** Songs to drop before the next owned one, when playback lands on a missing file. */
export function dropUntilOwned(
  items: Array<{ recordingMbid: string; owned: boolean }>,
): { drop: string[]; next: string | null } {
  const drop: string[] = [];
  for (const item of items) {
    if (item.owned) return { drop, next: item.recordingMbid };
    drop.push(item.recordingMbid);
  }
  return { drop, next: null };
}
