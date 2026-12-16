import { parseFile } from "music-metadata";

export type ProbeResult = {
  ok: boolean;
  reason?: string;
  durationSec: number | null;
  format: string | null;
  bitrate: number | null;
  title: string | null;
  artist: string | null;
  album: string | null;
  recordingMbid: string | null;
};

export async function probeFile(
  path: string,
  expected?: { durationSec?: number | null; recordingMbid?: string | null },
): Promise<ProbeResult> {
  try {
    const meta = await parseFile(path);
    const durationSec =
      meta.format.duration != null ? Math.round(meta.format.duration) : null;
    const format = (meta.format.container || meta.format.codec || "").toLowerCase() || null;
    const bitrate = meta.format.bitrate ? Math.round(meta.format.bitrate / 1000) : null;
    const recordingMbid =
      meta.common.musicbrainz_recordingid ??
      (meta.native?.["ID3v2.4"] as any)?.find?.((t: any) => t.id === "UFID")?.value?.identifier ??
      null;

    if (durationSec == null || durationSec <= 0) {
      return {
        ok: false,
        reason: "unreadable_or_zero_duration",
        durationSec,
        format,
        bitrate,
        title: meta.common.title ?? null,
        artist: meta.common.artist ?? null,
        album: meta.common.album ?? null,
        recordingMbid,
      };
    }

    if (
      expected?.durationSec != null &&
      durationSec !== expected.durationSec
    ) {
      return {
        ok: false,
        reason: `duration_mismatch_expected_${expected.durationSec}_got_${durationSec}`,
        durationSec,
        format,
        bitrate,
        title: meta.common.title ?? null,
        artist: meta.common.artist ?? null,
        album: meta.common.album ?? null,
        recordingMbid,
      };
    }

    return {
      ok: true,
      durationSec,
      format,
      bitrate,
      title: meta.common.title ?? null,
      artist: meta.common.artist ?? null,
      album: meta.common.album ?? null,
      recordingMbid,
    };
  } catch (err) {
    return {
      ok: false,
      reason: `corrupt_or_unreadable:${err instanceof Error ? err.message : String(err)}`,
      durationSec: null,
      format: null,
      bitrate: null,
      title: null,
      artist: null,
      album: null,
      recordingMbid: null,
    };
  }
}

/** Pure helper for tests: whole-second MB duration equality. */
export function durationsMatch(fileSec: number | null, mbSec: number | null): boolean {
  if (fileSec == null || mbSec == null) return false;
  return Math.round(fileSec) === Math.round(mbSec);
}
