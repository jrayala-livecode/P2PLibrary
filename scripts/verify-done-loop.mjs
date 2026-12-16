import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const requiredE2e = [
  "search.spec.ts",
  "play-local.spec.ts",
  "play-download.spec.ts",
  "library.spec.ts",
  "review.spec.ts",
  "settings.spec.ts",
  "album-queue.spec.ts",
  "playlist.spec.ts",
  "artist-nav.spec.ts",
];

const e2eDir = join(process.cwd(), "tests/e2e");
const present = new Set(readdirSync(e2eDir));
const missing = requiredE2e.filter((f) => !present.has(f));
if (missing.length) {
  console.error("Missing e2e specs:", missing.join(", "));
  process.exit(1);
}

const unitDir = join(process.cwd(), "tests/unit");
if (!existsSync(join(unitDir, "dedup.test.ts"))) {
  console.error("Missing dedup unit test");
  process.exit(1);
}

console.log("Running verify:done checklist…");
const unit = spawnSync("npm", ["test"], { stdio: "inherit", shell: true });
if (unit.status !== 0) process.exit(unit.status ?? 1);

const e2e = spawnSync("npm", ["run", "test:e2e"], { stdio: "inherit", shell: true });
if (e2e.status !== 0) process.exit(e2e.status ?? 1);

console.log("Done Loop criteria covered by tests: download, play, dedupe, album queue, UI routes.");
process.exit(0);
