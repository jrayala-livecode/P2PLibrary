import { copyFileSync, mkdirSync, renameSync, existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

function safeSegment(s: string): string {
  return s.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim() || "Unknown";
}

export function promoteToLibrary(opts: {
  sourcePath: string;
  libraryPath: string;
  artist: string;
  album: string;
  title: string;
  trackNo?: number;
}): string {
  const ext = basename(opts.sourcePath).includes(".")
    ? basename(opts.sourcePath).slice(basename(opts.sourcePath).lastIndexOf("."))
    : ".bin";
  const trackPrefix =
    opts.trackNo != null ? `${String(opts.trackNo).padStart(2, "0")} - ` : "";
  const destDir = join(
    opts.libraryPath,
    safeSegment(opts.artist),
    safeSegment(opts.album),
  );
  mkdirSync(destDir, { recursive: true });
  const dest = join(destDir, `${trackPrefix}${safeSegment(opts.title)}${ext}`);
  const tmp = `${dest}.partial`;
  copyFileSync(opts.sourcePath, tmp);
  renameSync(tmp, dest);
  return dest;
}

export function moveToQuarantine(sourcePath: string, quarantineDir: string): string {
  mkdirSync(quarantineDir, { recursive: true });
  const dest = join(quarantineDir, `${Date.now()}_${basename(sourcePath)}`);
  if (existsSync(sourcePath)) renameSync(sourcePath, dest);
  return dest;
}

export function stagingPathFor(stagingDir: string, filename: string): string {
  mkdirSync(stagingDir, { recursive: true });
  return join(stagingDir, basename(filename));
}

export { dirname };
