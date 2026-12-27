import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function killByDataDir(root) {
  for (const pid of readdirSync("/proc")) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const env = readFileSync(`/proc/${pid}/environ`, "utf8");
      if (env.includes(`P2P_DATA=${root}`)) process.kill(Number(pid), "SIGTERM");
    } catch {
      /* process exited or is not readable */
    }
  }
}

const appPath = process.argv[2];
if (!appPath) {
  console.error("usage: node scripts/smoke-desktop.mjs <app>");
  process.exit(1);
}

const root = mkdtempSync(join(tmpdir(), "p2p-desktop-"));
const music = join(root, "music");
mkdirSync(music);
writeFileSync(
  join(root, "setup.json"),
  JSON.stringify({
    username: "smoke",
    password: "smoke-password",
    libraryPath: music,
    apiKey: "smoke-api-key-16chars",
    webPort: 5030,
  }),
);

const child = spawn(appPath, [], {
  detached: true,
  env: {
    ...process.env,
    P2P_DATA: root,
    P2P_SMOKE: "1",
    APPIMAGE_EXTRACT_AND_RUN: "1",
  },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
child.stdout.on("data", (chunk) => {
  output += chunk;
});
child.stderr.on("data", (chunk) => {
  output += chunk;
});

try {
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`smoke timed out\n${output}`)), 60000);
    const poll = setInterval(() => {
      const match = output.match(/ready (http:\/\/127\.0\.0\.1:\d+)/);
      if (match) {
        clearTimeout(timer);
        clearInterval(poll);
        resolve(match[1]);
      }
      if (child.exitCode !== null) {
        clearTimeout(timer);
        clearInterval(poll);
        reject(new Error(`app exited ${child.exitCode}\n${output}`));
      }
    }, 200);
  });
  const health = await fetch(`${url}/api/health`);
  const page = await fetch(`${url}/`);
  if (!health.ok || !page.ok) throw new Error(`health ${health.status} page ${page.status}`);
  const body = await health.json();
  const slskd = body.checks?.find((check) => check.name === "slskd");
  if (!body.ok || !slskd?.ok) throw new Error(`slskd not ready: ${JSON.stringify(body)}`);
  const html = await page.text();
  if (!html.includes("P2PLibrary") && !html.includes("<div id=\"app\"")) {
    throw new Error("UI response was not the app shell");
  }
  console.log(`smoke ok ${url}`);
} finally {
  if (child.pid) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill();
    }
  }
  killByDataDir(root);
  child.stdout.destroy();
  child.stderr.destroy();
}
