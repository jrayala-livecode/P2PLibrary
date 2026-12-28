import { app, BrowserWindow, dialog, shell } from "electron";
import { join } from "node:path";
import { LoginError, startSoulseek, startWeb, type SlskdRun, type Stage } from "./boot.js";
import { registerIpc } from "./ipc.js";
import { installMenu } from "./menu.js";
import { layout, resolveRoot } from "./paths.js";
import { slskdBinary, stopSlskd } from "./runtime.js";
import { readSetup, writeSetup } from "./store.js";
import type { SlskdSetup } from "./slskdConfig.js";
import { mainWindow, page, settingsWindow, shellWindow } from "./windows.js";

app.setPath("userData", resolveRoot());

const smoke = process.env.P2P_SMOKE === "1";
const paths = layout(resolveRoot());
const logPath = join(paths.slskd, "slskd.log");
const state: { run: SlskdRun | null; shell: BrowserWindow | null; main: BrowserWindow | null; settings: BrowserWindow | null } =
  { run: null, shell: null, main: null, settings: null };

function resourcesDir(): string {
  return app.isPackaged ? process.resourcesPath : join(app.getAppPath(), "vendor");
}

function report(stage: Stage | "reset", detail?: string, error = false): void {
  state.shell?.webContents.send("stage", { stage, detail, error });
}

function fail(err: unknown): void {
  const message = err instanceof Error ? err.message : "Could not start";
  if (smoke || !state.shell) {
    console.error(message);
    if (smoke) app.quit();
    else dialog.showErrorBox("P2PLibrary", message);
    return;
  }
  report("server", message, true);
}

/** Second half of start-up: web server, then the main window. */
async function finish(): Promise<void> {
  if (!state.run) throw new Error("slskd is not running");
  const url = await startWeb(state.run, join(app.getAppPath(), "dist", "ui"), report);
  if (smoke) {
    console.log(`ready ${url}`);
    return;
  }
  state.main = mainWindow(url, openSettings);
  state.main.on("closed", () => (state.main = null));
  state.shell?.close();
  state.shell = null;
}

/** Start-up with a saved setup: slskd, login check, then the rest. */
async function launch(setup: SlskdSetup): Promise<void> {
  report("reset");
  try {
    state.run = await startSoulseek(slskdBinary(resourcesDir()), setup, report, { checkLogin: !smoke });
    if (state.run.login.state === "failed" && !smoke) {
      report("login", state.run.login.reason ?? "Soulseek did not accept the account.", true);
      return;
    }
    await finish();
  } catch (err) {
    fail(err);
  }
}

/** First-run or account fix: only persist the setup once Soulseek accepts it. */
async function connect(setup: SlskdSetup): Promise<void> {
  await stopSlskd(state.run?.child ?? null);
  state.run = null;
  const run = await startSoulseek(slskdBinary(resourcesDir()), setup, report, { checkLogin: true });
  if (run.login.state === "failed") {
    await stopSlskd(run.child);
    throw new LoginError(run.login.reason ?? "Soulseek did not accept the account.");
  }
  writeSetup(paths.setup, run.setup);
  state.run = run;
  void finish().catch(fail);
}

async function relaunch(): Promise<void> {
  await stopSlskd(state.run?.child ?? null);
  if (process.env.APPIMAGE) app.relaunch({ execPath: process.env.APPIMAGE, args: [] });
  else if (app.isPackaged) app.relaunch();
  else app.relaunch({ args: [app.getAppPath(), ...process.argv.slice(2)] }); // cwd moved to the data root
  app.exit(0);
}

function openSettings(): void {
  if (state.settings) return state.settings.focus();
  state.settings = settingsWindow(state.main);
  state.settings.on("closed", () => (state.settings = null));
}

function showSetup(): void {
  state.shell ??= shellWindow();
  void page(state.shell, "setup");
}

app.whenReady().then(async () => {
  installMenu({
    openSettings,
    openData: () => void shell.openPath(paths.root),
    openLog: () => void shell.openPath(logPath),
  });
  registerIpc({
    paths,
    logPath,
    parent: () => state.settings ?? state.shell ?? state.main,
    connect,
    relaunch,
    continueWithoutLogin: () => finish().catch(fail),
    fixAccount: () => {
      void stopSlskd(state.run?.child ?? null);
      state.run = null;
      showSetup();
    },
  });
  const setup = readSetup(paths.setup);
  if (!setup) {
    if (smoke) return fail(new Error("No setup.json for smoke run"));
    showSetup();
    return;
  }
  if (!smoke) {
    state.shell = shellWindow();
    await page(state.shell, "boot");
  }
  await launch(setup);
});

app.on("before-quit", () => {
  state.run?.child.kill();
});

app.on("window-all-closed", () => {
  if (!smoke) app.quit();
});
