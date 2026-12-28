import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, openSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ensureLayout, type DesktopPaths } from "./paths.js";
import { slskdYaml, type SlskdSetup } from "./slskdConfig.js";

export function slskdBinary(resources: string, platform = process.platform): string {
  const name = platform === "win32" ? "slskd.exe" : "slskd";
  return join(resources, "slskd", name);
}

function listenFree(): Promise<{ port: number; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      if (!port) {
        server.close();
        reject(new Error("no port"));
        return;
      }
      resolve({
        port,
        close: () => new Promise((done, fail) => server.close((err) => (err ? fail(err) : done()))),
      });
    });
    server.on("error", reject);
  });
}

/** Hold every socket until all ports are chosen, so two picks cannot match. */
export async function freePorts(count: number): Promise<number[]> {
  const held: Array<{ port: number; close: () => Promise<void> }> = [];
  try {
    for (let i = 0; i < count; i++) held.push(await listenFree());
    return held.map((item) => item.port);
  } finally {
    await Promise.all(held.map((item) => item.close()));
  }
}

export async function waitFor(url: string, headers: Record<string, string>, ms = 30000): Promise<void> {
  const end = Date.now() + ms;
  let last = "no response";
  while (Date.now() < end) {
    try {
      const res = await fetch(url, { headers });
      if (res.ok) return;
      last = String(res.status);
    } catch (err) {
      last = err instanceof Error ? err.message : "unreachable";
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}: ${last}`);
}

export function startSlskd(
  bin: string,
  paths: DesktopPaths,
  setup: SlskdSetup,
  listenPort: number,
  logPath: string,
): ChildProcess {
  if (!existsSync(bin)) throw new Error(`slskd is missing at ${bin}`);
  const config = join(paths.slskd, "slskd.yml");
  writeFileSync(config, slskdYaml(setup, paths, listenPort), { mode: 0o600 });
  const log = openSync(logPath, "a");
  return spawn(bin, ["--config", config, "--app-dir", paths.slskd], {
    stdio: ["ignore", log, log],
    windowsHide: true,
  });
}

/** Kill slskd and wait until the process is gone, so a restart can reuse its ports. */
export function stopSlskd(child: ChildProcess | null): Promise<void> {
  if (!child || child.exitCode !== null || child.signalCode) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve();
    }, 5000);
    child.once("exit", done);
    child.kill();
  });
}

export async function startServer(paths: DesktopPaths, setup: SlskdSetup, port: number): Promise<string> {
  ensureLayout(paths);
  process.chdir(paths.root);
  process.env.P2P_DESKTOP = "1";
  process.env.LASTFM_API_KEY = setup.lastfmApiKey?.trim() ?? "";
  process.env.LASTFM_API_SECRET = setup.lastfmApiSecret?.trim() ?? "";
  process.env.HOST = "127.0.0.1";
  process.env.PORT = String(port);
  process.env.SLSKD_URL = `http://127.0.0.1:${setup.webPort}`;
  process.env.SLSKD_API_KEY = setup.apiKey;
  process.env.LIBRARY_PATH = setup.libraryPath;
  process.env.SLSKD_COMPLETED_PATH = setup.downloadsPath?.trim() || paths.incoming;
  process.env.SLSKD_INCOMPLETE_PATH = paths.incomplete;
  process.env.DATA_DIR = paths.data;
  process.env.STAGING_DIR = paths.staging;
  process.env.QUARANTINE_DIR = paths.quarantine;
  process.env.NODE_ENV = "production";
  const serverDir = join(import.meta.dirname, "..", "server");
  const { loadConfig } = await import(pathToFileURL(join(serverDir, "config.js")).href);
  const { createApp } = await import(pathToFileURL(join(serverDir, "app.js")).href);
  const { serve } = await import("@hono/node-server");
  const config = loadConfig();
  const { app } = await createApp({ config });
  await new Promise<void>((resolve) => {
    serve({ fetch: app.fetch, hostname: "127.0.0.1", port }, () => resolve());
  });
  return `http://127.0.0.1:${port}`;
}
