import { copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const name of ["setup.html", "preload.cjs"]) {
  copyFileSync(join(root, "desktop", name), join(root, "dist", "desktop", name));
}
