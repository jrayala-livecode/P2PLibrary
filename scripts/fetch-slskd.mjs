import { chmodSync, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const VERSION = "0.26.2";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const rid = process.env.SLSKD_RID || localRid();
const dest = join(root, "vendor", "slskd");

function localRid() {
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  if (process.platform === "win32") return `win-${arch}`;
  if (process.platform === "darwin") return `osx-${arch}`;
  return `linux-${arch}`;
}

const zipName = `slskd-${VERSION}-${rid}.zip`;
const url = `https://github.com/slskd/slskd/releases/download/${VERSION}/${zipName}`;
const zipPath = join(root, "vendor", zipName);

mkdirSync(join(root, "vendor"), { recursive: true });
if (!existsSync(zipPath)) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`download failed ${res.status} ${url}`);
  await pipeline(res.body, createWriteStream(zipPath));
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
if (process.platform === "win32") execFileSync("tar", ["-xf", zipPath, "-C", dest]);
else execFileSync("unzip", ["-q", zipPath, "-d", dest]);

const nested = readdirSync(dest, { withFileTypes: true }).find((d) => d.isDirectory());
if (nested && !existsSync(join(dest, "slskd")) && !existsSync(join(dest, "slskd.exe"))) {
  const inner = join(dest, nested.name);
  for (const name of readdirSync(inner)) renameSync(join(inner, name), join(dest, name));
  rmSync(inner, { recursive: true, force: true });
}

if (process.platform !== "win32") {
  const bin = join(dest, "slskd");
  if (existsSync(bin)) chmodSync(bin, 0o755);
}

const license = await fetch(`https://raw.githubusercontent.com/slskd/slskd/${VERSION}/LICENSE`);
if (!license.ok) throw new Error(`slskd license download failed ${license.status}`);
writeFileSync(join(dest, "LICENSE"), await license.text());
writeFileSync(
  join(dest, "SOURCE.txt"),
  `slskd ${VERSION} is unmodified and licensed under AGPL-3.0.\nSource: https://github.com/slskd/slskd/tree/${VERSION}\n`,
);
console.log(`slskd ${VERSION} ${rid} -> ${dest}`);
