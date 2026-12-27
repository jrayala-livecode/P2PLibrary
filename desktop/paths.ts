import { accessSync, constants, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export type DesktopPaths = {
  root: string;
  data: string;
  staging: string;
  quarantine: string;
  incoming: string;
  incomplete: string;
  slskd: string;
  setup: string;
};

function writable(dir: string): boolean {
  try {
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** Folder that holds the portable file, when the OS exposes one. */
export function portableDir(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.PORTABLE_EXECUTABLE_DIR) return env.PORTABLE_EXECUTABLE_DIR;
  if (env.APPIMAGE) return dirname(env.APPIMAGE);
  return null;
}

export function defaultUserRoot(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
): string {
  if (platform === "win32") return join(env.LOCALAPPDATA || join(home, "AppData", "Local"), "P2PLibrary");
  if (platform === "darwin") return join(home, "Library", "Application Support", "P2PLibrary");
  return join(env.XDG_DATA_HOME || join(home, ".local", "share"), "p2plibrary");
}

/** App data beside the portable file when that folder is writable. Music stays where the user picked. */
export function resolveRoot(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string {
  if (env.P2P_DATA) return env.P2P_DATA;
  const beside = portableDir(env);
  if (beside && writable(join(beside, "P2PLibrary-data"))) return join(beside, "P2PLibrary-data");
  return defaultUserRoot(platform, env);
}

export function layout(root: string): DesktopPaths {
  return {
    root,
    data: join(root, "data"),
    staging: join(root, "staging"),
    quarantine: join(root, "quarantine"),
    incoming: join(root, "incoming"),
    incomplete: join(root, "incomplete"),
    slskd: join(root, "slskd"),
    setup: join(root, "setup.json"),
  };
}

export function ensureLayout(paths: DesktopPaths): void {
  for (const dir of [paths.data, paths.staging, paths.quarantine, paths.incoming, paths.incomplete, paths.slskd]) {
    mkdirSync(dir, { recursive: true });
  }
}
