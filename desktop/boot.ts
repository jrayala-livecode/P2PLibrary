import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { ChildProcess } from "node:child_process";
import { ensureLayout, layout, resolveRoot, type DesktopPaths } from "./paths.js";
import { freePorts, startServer, startSlskd, stopSlskd, waitFor } from "./runtime.js";
import { logTail, waitForLogin, type LoginResult } from "./soulseek.js";
import type { SlskdSetup } from "./slskdConfig.js";

export type Stage = "ports" | "slskd" | "login" | "server" | "ready";
export type StageReport = (stage: Stage, detail?: string) => void;

export type SlskdRun = {
  child: ChildProcess;
  setup: SlskdSetup;
  port: number;
  logPath: string;
  paths: DesktopPaths;
  login: LoginResult;
};

export class LoginError extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}

/** Start slskd for this setup and find out whether Soulseek accepts the account. */
export async function startSoulseek(
  bin: string,
  setup: SlskdSetup,
  report: StageReport,
  opts: { checkLogin: boolean; loginMs?: number } = { checkLogin: true },
): Promise<SlskdRun> {
  const paths = layout(resolveRoot());
  ensureLayout(paths);
  mkdirSync(setup.libraryPath, { recursive: true });
  if (setup.downloadsPath?.trim()) mkdirSync(setup.downloadsPath.trim(), { recursive: true });
  report("ports");
  const [listenPort, webPort, port] = await freePorts(3);
  const ready = { ...setup, webPort };
  const logPath = join(paths.slskd, "slskd.log");
  report("slskd");
  const child = startSlskd(bin, paths, ready, listenPort, logPath);
  const base = `http://127.0.0.1:${webPort}`;
  try {
    await waitFor(`${base}/health`, { "X-API-Key": ready.apiKey }, 45000);
  } catch (err) {
    await stopSlskd(child);
    const detail = logTail(logPath, 1500);
    const message = err instanceof Error ? err.message : "slskd did not start";
    throw new Error(detail ? `${message}\n${detail}` : message);
  }
  let login: LoginResult = { state: "connecting", reason: null };
  if (opts.checkLogin) {
    report("login");
    login = await waitForLogin(base, ready.apiKey, logPath, opts.loginMs);
  }
  return { child, setup: ready, port, logPath, paths, login };
}

/** Start the P2PLibrary server against a running slskd and return its URL. */
export async function startWeb(run: SlskdRun, uiDist: string, report: StageReport): Promise<string> {
  report("server");
  process.env.P2P_UI_DIST = uiDist;
  const url = await startServer(run.paths, run.setup, run.port);
  await waitFor(`${url}/api/health`, {});
  report("ready", url);
  return url;
}
