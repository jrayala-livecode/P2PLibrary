import { createReadStream, existsSync, statSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { parseStream } from "music-metadata";
import type { Db } from "../db/client.js";
import { findByPath, upsertTrack } from "../db/repos/tracks.js";

const AUDIO_EXT = new Set([".flac", ".mp3", ".opus", ".m4a", ".aac", ".ogg", ".wav"]);

async function walk(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (AUDIO_EXT.has(extname(e.name).toLowerCase())) out.push(p);
  }
  return out;
}

export async function scanLibrary(db: Db, libraryPath: string): Promise<{ scanned: number; upserted: number }> {
  const files = await walk(libraryPath);
  let upserted = 0;
  for (const path of files) {
    const st = statSync(path);
    const existing = findByPath(db, path);
    if (existing && existing.mtime_ms === st.mtimeMs && existing.size === st.size) continue;
    try {
      const meta = await parseStream(createReadStream(path), { mimeType: undefined, size: st.size }, { duration: true });
      upsertTrack(db, {
        path,
        title: meta.common.title ?? null,
        artist: meta.common.artist ?? null,
        artist_mbid: meta.common.musicbrainz_artistid?.[0] ?? null,
        album: meta.common.album ?? null,
        duration_sec: meta.format.duration != null ? Math.round(meta.format.duration) : null,
        format: (meta.format.container || meta.format.codec || extname(path).slice(1)).toLowerCase(),
        bitrate: meta.format.bitrate ? Math.round(meta.format.bitrate / 1000) : null,
        size: st.size,
        mtime_ms: st.mtimeMs,
        recording_mbid: meta.common.musicbrainz_recordingid ?? null,
        release_mbid: meta.common.musicbrainz_albumid ?? null,
        status: "ready",
      });
      upserted += 1;
    } catch {
      upsertTrack(db, {
        path,
        size: st.size,
        mtime_ms: st.mtimeMs,
        status: "unreadable",
      });
    }
  }
  return { scanned: files.length, upserted };
}
