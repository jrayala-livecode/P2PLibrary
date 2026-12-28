import { readFileSync } from "node:fs";

export type LoginState = "logged_in" | "connecting" | "failed";

type ServerInfo = { isLoggedIn?: boolean; isTransitioning?: boolean; state?: string };

/** Reduce the `server` block of slskd GET /api/v0/application to one of three states. */
export function parseServerState(body: unknown): LoginState {
  if (!body || typeof body !== "object") return "connecting";
  const outer = body as { server?: ServerInfo } & ServerInfo;
  const b = outer.server ?? outer;
  if (b.isLoggedIn) return "logged_in";
  const state = String(b.state ?? "");
  if (/LoggedIn/i.test(state)) return "logged_in";
  if (b.isTransitioning || /Connecting|LoggingIn/i.test(state)) return "connecting";
  if (/Disconnected/i.test(state)) return "failed";
  return "connecting";
}

const reasons: Array<[RegExp, string]> = [
  [/INVALIDPASS/i, "Wrong password. If the name is new, someone else already owns it."],
  [/INVALIDUSERNAME/i, "Soulseek rejected that username. Use letters and numbers only."],
  [/Login failed[^\n]*/i, "Soulseek did not accept that account."],
  [/Failed to connect[^\n]*|No such host|Network is unreachable/i, "Could not reach the Soulseek server. Check your internet connection."],
];

/** Plain-language reason taken from the slskd log tail, if one is there. */
export function loginFailureReason(logTail: string): string | null {
  for (const [re, text] of reasons) if (re.test(logTail)) return text;
  return null;
}

export function logTail(path: string, bytes = 4000): string {
  try {
    return readFileSync(path, "utf8").slice(-bytes);
  } catch {
    return "";
  }
}

export type LoginResult = { state: LoginState; reason: string | null };

/** Poll slskd until it is logged in, gives up, or the time runs out. */
export async function waitForLogin(
  base: string,
  apiKey: string,
  logPath: string,
  ms = 30000,
): Promise<LoginResult> {
  const end = Date.now() + ms;
  let failedSince = 0;
  while (Date.now() < end) {
    const tail = logTail(logPath);
    const reason = loginFailureReason(tail);
    if (reason) return { state: "failed", reason };
    let state: LoginState = "connecting";
    try {
      const res = await fetch(`${base}/api/v0/application`, { headers: { "X-API-Key": apiKey } });
      if (res.ok) state = parseServerState(await res.json());
    } catch {
      /* slskd still booting */
    }
    if (state === "logged_in") return { state, reason: null };
    if (state === "failed") {
      failedSince ||= Date.now();
      if (Date.now() - failedSince > 8000) return { state, reason: "Soulseek did not accept that account." };
    } else failedSince = 0;
    await new Promise((r) => setTimeout(r, 500));
  }
  return { state: "connecting", reason: "Soulseek is taking too long to answer." };
}
