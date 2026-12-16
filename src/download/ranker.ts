import { durationsMatch } from "../validate/duration.js";

export type Candidate = {
  username: string;
  filename: string;
  size: number;
  bitrate?: number | null;
  length?: number | null;
  code?: string | null;
  speed?: number | null;
  /** The peer can start the upload now instead of queuing it. */
  freeSlot?: boolean | null;
  queueLength?: number | null;
  format?: string | null;
};

export type RankSettings = {
  formats: string[];
  minBitrate: number;
  expectedDurationSec?: number | null;
};

/** Peers that would only queue the upload come last; unknown counts as free. */
const waits = (c: Candidate) => (c.freeSlot === false ? 1 : 0);

function detectFormat(filename: string, bitrate?: number | null): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".flac")) return "flac";
  if (lower.endsWith(".mp3")) {
    const br = bitrate ?? 0;
    if (br >= 320) return "mp3_320";
    if (br >= 256) return "mp3_256";
    if (br >= 192) return "mp3_192";
    return "mp3_low";
  }
  if (lower.endsWith(".opus")) return "opus";
  if (lower.endsWith(".m4a") || lower.endsWith(".aac")) return "aac";
  if (lower.endsWith(".wav")) return "wav";
  return "unknown";
}

export function rankCandidates(candidates: Candidate[], settings: RankSettings): Candidate[] {
  const order = new Map(settings.formats.map((f, i) => [f, i]));
  return [...candidates]
    .map((c) => ({
      ...c,
      format: c.format ?? detectFormat(c.filename, c.bitrate),
    }))
    .filter((c) => {
      const fmt = c.format!;
      if (!settings.formats.includes(fmt)) return false;
      if (fmt.startsWith("mp3") && (c.bitrate ?? 0) > 0 && (c.bitrate ?? 0) < settings.minBitrate) {
        return false;
      }
      if (
        settings.expectedDurationSec != null &&
        c.length != null &&
        !durationsMatch(c.length, settings.expectedDurationSec)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const ai = order.get(a.format!) ?? 999;
      const bi = order.get(b.format!) ?? 999;
      if (ai !== bi) return ai - bi;
      if (waits(a) !== waits(b)) return waits(a) - waits(b);
      return (b.speed ?? 0) - (a.speed ?? 0);
    });
}

export { detectFormat };
