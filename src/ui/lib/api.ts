const BUSY_CODE = "musicbrainz_unavailable";
const MAX_AUTO_WAIT_SEC = 3;

export class ApiError extends Error {
  constructor(
    /** The server's error code when it sent one, otherwise the response text. */
    message: string,
    readonly status: number,
    readonly retryAfterSec: number | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** True when the server could not reach MusicBrainz; the same request may work in a moment. */
export const isBusy = (err: unknown) =>
  (err instanceof ApiError && err.status === 503) || err === BUSY_CODE;

export const BUSY_TEXT = "MusicBrainz is busy. Try again in a moment.";

async function request(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
}

async function toError(res: Response): Promise<ApiError> {
  const text = await res.text();
  let code = text || res.statusText;
  try {
    const body = JSON.parse(text) as { error?: unknown };
    if (typeof body.error === "string") code = body.error;
  } catch {
    /* not JSON: keep the text */
  }
  const retryAfter = Number(res.headers.get("retry-after"));
  return new ApiError(code, res.status, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null);
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await request(path, init);
  // A read that hit a busy MusicBrainz is repeated once before the user is bothered.
  if (res.status === 503 && (init?.method ?? "GET") === "GET") {
    const wait = Math.min(MAX_AUTO_WAIT_SEC, (await toError(res)).retryAfterSec ?? 1);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    res = await request(path, init);
  }
  if (!res.ok) throw await toError(res);
  return res.json() as Promise<T>;
}
