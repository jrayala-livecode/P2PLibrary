import { app, dialog, ipcMain, shell, type BrowserWindow } from "electron";
import type { DesktopPaths } from "./paths.js";
import { readSetup, writeSetup } from "./store.js";
import type { SlskdSetup } from "./slskdConfig.js";
import { mergeSetup, validateInput, type SetupInput } from "./setupInput.js";

type IpcDeps = {
  paths: DesktopPaths;
  logPath: string;
  parent: () => BrowserWindow | null;
  connect: (setup: SlskdSetup) => Promise<void>;
  relaunch: () => Promise<void>;
  continueWithoutLogin: () => void;
  fixAccount: () => void;
};

type Reply = { ok: true } | { ok: false; error: string };

export function registerIpc(deps: IpcDeps): void {
  ipcMain.handle("pick-folder", async () => {
    const parent = deps.parent();
    const options = { properties: ["openDirectory" as const, "createDirectory" as const] };
    const picked = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options);
    return picked.filePaths[0] ?? "";
  });

  ipcMain.handle("prefill", () => {
    const saved = readSetup(deps.paths.setup);
    return { username: saved?.username ?? "", libraryPath: saved?.libraryPath ?? "" };
  });

  ipcMain.handle("connect", async (_e, input: SetupInput): Promise<Reply> => {
    const invalid = validateInput(input);
    if (invalid) return { ok: false, error: invalid };
    try {
      await deps.connect(mergeSetup(input, readSetup(deps.paths.setup)));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Could not connect" };
    }
  });

  ipcMain.handle("get-settings", () => {
    const saved = readSetup(deps.paths.setup);
    return { ...saved, root: deps.paths.root, logPath: deps.logPath };
  });

  ipcMain.handle("save-settings", async (_e, input: SetupInput): Promise<Reply> => {
    const invalid = validateInput(input);
    if (invalid) return { ok: false, error: invalid };
    writeSetup(deps.paths.setup, mergeSetup(input, readSetup(deps.paths.setup)));
    setTimeout(() => void deps.relaunch(), 300);
    return { ok: true };
  });

  ipcMain.handle("action", async (_e, name: string) => {
    if (name === "quit") app.quit();
    else if (name === "retry") await deps.relaunch();
    else if (name === "continue") deps.continueWithoutLogin();
    else if (name === "fix-account") deps.fixAccount();
    else if (name === "open-log") await shell.openPath(deps.logPath);
    else if (name === "open-data") await shell.openPath(deps.paths.root);
  });
}
