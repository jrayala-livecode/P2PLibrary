import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ChildProcess } from "node:child_process";
import { ensureLayout, layout, resolveRoot } from "./paths.js";
import { freePorts, slskdBinary, startServer, startSlskd, waitFor } from "./runtime.js";
import { newApiKey, readSetup, writeSetup } from "./store.js";
import type { SlskdSetup } from "./slskdConfig.js";

let slskd: ChildProcess | null = null;
let win: BrowserWindow | null = null;

app.setPath("userData", resolveRoot());

function resourcesDir(): string {
  return app.isPackaged ? process.resourcesPath : join(app.getAppPath(), "vendor");
}

function slskdLog(path: string): string {
  try {
    return readFileSync(path, "utf8").slice(-1500);
  } catch {
    return "";
  }
}

async function boot(setup: SlskdSetup): Promise<string> {
  const paths = layout(resolveRoot());
  ensureLayout(paths);
  mkdirSync(setup.libraryPath, { recursive: true });
  const [listenPort, webPort, port] = await freePorts(3);
  const ready = { ...setup, webPort };
  const logPath = join(paths.slskd, "slskd.log");
  slskd = startSlskd(slskdBinary(resourcesDir()), paths, ready, listenPort, logPath);
  try {
    await waitFor(`http://127.0.0.1:${webPort}/health`, { "X-API-Key": ready.apiKey }, 45000);
  } catch (err) {
    const detail = slskdLog(logPath);
    const message = err instanceof Error ? err.message : "slskd did not start";
    throw new Error(detail ? `${message}\n${detail}` : message);
  }
  process.env.P2P_DESKTOP = "1";
  process.env.P2P_UI_DIST = join(app.getAppPath(), "dist", "ui");
  process.env.LASTFM_API_KEY = "";
  process.env.LASTFM_API_SECRET = "";
  const url = await startServer(paths, ready, port);
  await waitFor(`${url}/api/health`, {});
  return url;
}

function setupWindow(): Promise<SlskdSetup> {
  return new Promise((resolve, reject) => {
    let saved = false;
    const form = new BrowserWindow({
      width: 520,
      height: 460,
      resizable: false,
      webPreferences: { preload: join(import.meta.dirname, "preload.cjs"), contextIsolation: true },
    });
    void form.loadFile(join(import.meta.dirname, "setup.html"));
    ipcMain.handle("pick-folder", async () => {
      const picked = await dialog.showOpenDialog(form, { properties: ["openDirectory", "createDirectory"] });
      return picked.filePaths[0] ?? "";
    });
    ipcMain.handle("save-setup", (_e, input: { username: string; password: string; libraryPath: string }) => {
      const username = input.username.trim();
      const libraryPath = input.libraryPath.trim();
      if (!username || !input.password || !libraryPath) return false;
      const paths = layout(resolveRoot());
      const previous = readSetup(paths.setup);
      const setup: SlskdSetup = {
        username,
        password: input.password,
        libraryPath,
        apiKey: previous?.apiKey ?? newApiKey(),
        webPort: 5030,
      };
      writeSetup(paths.setup, setup);
      saved = true;
      form.close();
      resolve(setup);
      return true;
    });
    form.on("closed", () => {
      ipcMain.removeHandler("pick-folder");
      ipcMain.removeHandler("save-setup");
      if (!saved) reject(new Error("Setup closed before it was saved"));
    });
  });
}

async function openApp(setup: SlskdSetup) {
  const url = await boot(setup);
  if (process.env.P2P_SMOKE === "1") {
    console.log(`ready ${url}`);
    return;
  }
  win = new BrowserWindow({ width: 1280, height: 840, backgroundColor: "#030303" });
  void win.loadURL(url);
}

app.whenReady().then(async () => {
  try {
    const paths = layout(resolveRoot());
    ensureLayout(paths);
    const setup = readSetup(paths.setup) ?? (await setupWindow());
    await openApp(setup);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start";
    if (process.env.P2P_SMOKE === "1") console.error(message);
    else dialog.showErrorBox("P2PLibrary", message);
    app.quit();
  }
});

app.on("before-quit", () => {
  slskd?.kill();
});

app.on("window-all-closed", () => {
  if (process.env.P2P_SMOKE !== "1") app.quit();
});
