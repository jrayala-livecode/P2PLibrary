import { createHash } from "node:crypto";

/**
 * Last.fm api_sig: params sorted by key, key+value concatenated, secret appended, MD5.
 * The `format` and `callback` keys are never signed.
 */
export function lastFmSig(params: Record<string, string>, secret: string): string {
  const parts = Object.keys(params)
    .filter((k) => k !== "format" && k !== "callback" && params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}${params[k]}`);
  return createHash("md5").update(parts.join("") + secret).digest("hex");
}
