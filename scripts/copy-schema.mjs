import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dest = join(root, "dist", "server", "db");
mkdirSync(dest, { recursive: true });
copyFileSync(join(root, "src", "db", "schema.sql"), join(dest, "schema.sql"));
