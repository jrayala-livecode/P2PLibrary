import { statfs } from "node:fs/promises";

export type DiskSpace = { freeBytes: number; totalBytes: number };

/** Space on the volume that holds `path`; `null` when it cannot be read. */
export async function diskSpace(path: string): Promise<DiskSpace | null> {
  try {
    const fs = await statfs(path);
    return { freeBytes: fs.bavail * fs.bsize, totalBytes: fs.blocks * fs.bsize };
  } catch {
    return null;
  }
}
