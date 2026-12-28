import { BrowserWindow } from "electron";
import { join } from "node:path";

const here = import.meta.dirname;

function page(win: BrowserWindow, name: string): Promise<void> {
  return win.loadFile(join(here, "ui", `${name}.html`));
}

function small(width: number, height: number): BrowserWindow {
  return new BrowserWindow({
    width,
    height,
    resizable: false,
    autoHideMenuBar: true,
    backgroundColor: "#0b0b0b",
    webPreferences: { preload: join(here, "preload.cjs"), contextIsolation: true },
  });
}

/** One small window used for first-run setup and for start-up progress. */
export function shellWindow(): BrowserWindow {
  return small(540, 640);
}

export function settingsWindow(parent: BrowserWindow | null): BrowserWindow {
  const win = new BrowserWindow({
    width: 560,
    height: 860,
    minHeight: 500,
    parent: parent ?? undefined,
    autoHideMenuBar: true,
    backgroundColor: "#0b0b0b",
    webPreferences: { preload: join(here, "preload.cjs"), contextIsolation: true },
  });
  void page(win, "settings");
  return win;
}

export const SETTINGS_PATH = "/desktop/settings";

export function mainWindow(url: string, onSettings: () => void): BrowserWindow {
  const win = new BrowserWindow({ width: 1280, height: 840, backgroundColor: "#030303", show: false });
  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (new URL(target).pathname === SETTINGS_PATH) onSettings();
    return { action: "deny" };
  });
  void win.loadURL(url);
  return win;
}

export { page };
