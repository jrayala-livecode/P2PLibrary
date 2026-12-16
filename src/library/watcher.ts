import chokidar from "chokidar";
import type { Db } from "../db/client.js";
import { scanLibrary } from "./scanner.js";

export function watchLibrary(db: Db, libraryPath: string): { close: () => Promise<void> } {
  let timer: NodeJS.Timeout | null = null;
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void scanLibrary(db, libraryPath);
    }, 2000);
  };
  const watcher = chokidar.watch(libraryPath, {
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 1500, pollInterval: 200 },
  });
  watcher.on("add", schedule).on("change", schedule).on("unlink", schedule);
  return {
    close: async () => {
      if (timer) clearTimeout(timer);
      await watcher.close();
    },
  };
}
