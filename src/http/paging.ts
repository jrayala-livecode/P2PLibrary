import type { Context } from "hono";

const int = (raw: string | undefined) => {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(n) ? n : undefined;
};

/** `?offset=&limit=` with the limit clamped to 1..200. */
export function pageParams(c: Context, defaultLimit = 100): { offset: number; limit: number } {
  return {
    offset: Math.max(0, int(c.req.query("offset")) ?? 0),
    limit: Math.max(1, Math.min(200, int(c.req.query("limit")) ?? defaultLimit)),
  };
}

export function oneOf<T extends string>(raw: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(raw as T) ? (raw as T) : fallback;
}
