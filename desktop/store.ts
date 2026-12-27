import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import type { SlskdSetup } from "./slskdConfig.js";
import { setupReady } from "./slskdConfig.js";

export function newApiKey(): string {
  return randomBytes(24).toString("hex");
}

export function readSetup(path: string): SlskdSetup | null {
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<SlskdSetup>;
    return setupReady(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSetup(path: string, setup: SlskdSetup): void {
  writeFileSync(path, JSON.stringify(setup, null, 2));
  try {
    chmodSync(path, 0o600);
  } catch {
    /* Windows ignores the mode */
  }
}
