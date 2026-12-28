import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const requiredE2e = [
  "search",
  "play-local",
  "play-download",
  "library",
  "review",
  "settings",
  "album-queue",
  "playlist",
  "artist-nav",
  "virtual-list",
  "scroll-restore",
  "router",
  "player",
  "mobile",
  "visual",
  "a11y",
  "mb-outage",
  "album-full",
  "selection",
  "downloads",
  "explore-discovery",
  "radio",
];
const requiredUnit = ["dedup", "routes", "pageLoader", "queueLogic", "retry", "mbTransport", "albumMerge", "selectionLogic", "ranker", "slskdSearch", "downloadMonitor", "lastfmSig", "searchQueries", "artDisk", "artworkResolve", "radioPick", "desktopConfig", "desktopLogin"];

const missing = [
  ...requiredE2e.map((name) => join("tests/e2e", `${name}.spec.ts`)),
  ...requiredUnit.map((name) => join("tests/unit", `${name}.test.ts`)),
].filter((file) => !existsSync(join(process.cwd(), file)));
if (missing.length) {
  console.error("Missing tests:", missing.join(", "));
  process.exit(1);
}

// The e2e server serves the built UI, so the build has to come before Playwright.
const steps = [["run", "check"], ["test"], ["run", "build"], ["run", "test:e2e"]];

for (const args of steps) {
  const run = spawnSync("npm", args, {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, CI: "1" },
  });
  if (run.status !== 0) process.exit(run.status ?? 1);
}

console.log(
  "verify:done passed: types, unit, integration, and e2e (paging, scroll restore, router, player, mobile, visual, a11y).",
);
