/** Download an image URL; returns null on non-image / errors. */
export async function fetchImageBytes(
  url: string,
  userAgent: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 12_000,
): Promise<{ body: Buffer; contentType: string } | null> {
  try {
    const res = await fetchFn(url, {
      headers: { "User-Agent": userAgent, Accept: "image/*,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ctype && !ctype.startsWith("image/") && !ctype.includes("octet-stream")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 8 || buf.length > 8_000_000) return null;
    return { body: buf, contentType: sniffContentType(buf, ctype) };
  } catch {
    return null;
  }
}

function sniffContentType(buf: Buffer, declared: string): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf[0] === 0x47 && buf[1] === 0x49) return "image/gif";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (declared.startsWith("image/")) return declared.split(";")[0]!.trim();
  return "image/jpeg";
}
