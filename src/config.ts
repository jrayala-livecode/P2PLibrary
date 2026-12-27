import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const DEFAULT_FORMATS = ["flac", "mp3_320", "mp3_256", "mp3_192"] as const;

function loadDotEnv(path = resolve(process.cwd(), ".env")) {
  if (process.env.P2P_DESKTOP === "1") return;
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const i = trimmed.indexOf("=");
    if (i < 0) continue;
    const key = trimmed.slice(0, i).trim();
    const val = trimmed.slice(i + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadDotEnv();

const envSchema = z.object({
  SLSKD_URL: z.string().url().default("http://127.0.0.1:5030"),
  SLSKD_API_KEY: z.string().default(""),
  LIBRARY_PATH: z.string().default("/mnt/pool/internal/music/completed"),
  SLSKD_COMPLETED_PATH: z.string().default("/mnt/pool/internal/music/incoming"),
  SLSKD_INCOMPLETE_PATH: z.string().default("/mnt/pool/internal/music/downloading"),
  DATA_DIR: z.string().default("./data"),
  STAGING_DIR: z.string().default("./staging"),
  QUARANTINE_DIR: z.string().default("./quarantine"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z.string().default("development"),
  LASTFM_API_KEY: z.string().default(""),
  LASTFM_API_SECRET: z.string().default(""),
});

export type AppConfig = z.infer<typeof envSchema> & {
  formats: string[];
  minBitrate: number;
  maxAttempts: number;
  stuckTimeoutMs: number;
  userAgent: string;
  dbPath: string;
};

export function loadConfig(overrides: Partial<z.infer<typeof envSchema>> = {}): AppConfig {
  const parsed = envSchema.parse({ ...process.env, ...overrides });
  for (const dir of [parsed.DATA_DIR, parsed.STAGING_DIR, parsed.QUARANTINE_DIR]) {
    mkdirSync(dir, { recursive: true });
  }
  return {
    ...parsed,
    formats: [...DEFAULT_FORMATS],
    minBitrate: 192,
    maxAttempts: 3,
    stuckTimeoutMs: 10 * 60 * 1000,
    userAgent: "P2PLibrary/0.1 (https://github.com/jrayala-livecode/P2PLibrary)",
    dbPath: resolve(parsed.DATA_DIR, "p2plibrary.db"),
  };
}

export { DEFAULT_FORMATS };
