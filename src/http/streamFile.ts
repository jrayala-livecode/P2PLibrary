import type { Context } from "hono";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname } from "node:path";
import { Readable } from "node:stream";

const CONTENT_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".flac": "audio/flac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
};

/** Serves a local file with single-range support, as media elements require for seeking. */
export function streamFile(c: Context, path: string): Response {
  if (!existsSync(path)) return c.json({ error: "not_found" }, 404);
  const size = statSync(path).size;
  const headers: Record<string, string> = {
    "Accept-Ranges": "bytes",
    "Content-Type": CONTENT_TYPES[extname(path).toLowerCase()] ?? "application/octet-stream",
  };

  const m = /bytes=(\d*)-(\d*)/.exec(c.req.header("range") ?? "");
  if (m && (m[1] || m[2])) {
    // "bytes=-N" asks for the last N bytes.
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    return new Response(Readable.toWeb(createReadStream(path, { start, end })) as any, {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  return new Response(Readable.toWeb(createReadStream(path)) as any, {
    headers: { ...headers, "Content-Length": String(size) },
  });
}
