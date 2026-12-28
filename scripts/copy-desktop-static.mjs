import { cpSync, copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist", "desktop");
mkdirSync(out, { recursive: true });
copyFileSync(join(root, "desktop", "preload.cjs"), join(out, "preload.cjs"));
cpSync(join(root, "desktop", "ui"), join(out, "ui"), { recursive: true });
