import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { insertJob, updateJob } from "../src/db/repos/jobs.js";
import type { ArtworkService } from "../src/discovery/artwork.js";
import { FakeMusicBrainz } from "../src/discovery/musicbrainz.js";
import { FakeLastFm } from "../src/discovery/fakeLastFm.js";
import { FakeSlskdClient } from "../src/download/slskdClient.js";
import { buildCatalog, coverSvg, IDS } from "./e2e/catalog.js";
import { resetState, seedLibrary } from "./e2e/seed.js";
import { makeToneWav } from "./e2e/wav.js";

const root = join(process.cwd(), "data", "e2e");
if (existsSync(root)) rmSync(root, { recursive: true, force: true });
const library = join(root, "lib");
const incoming = join(root, "incoming");
const staging = join(root, "staging");
const quarantine = join(root, "quarantine");
const dataDir = join(root, "db");
for (const d of [library, incoming, staging, quarantine, dataDir]) mkdirSync(d, { recursive: true });

/** What the fake peer "uploads" for every download. */
const sample = join(root, "sample.wav");
writeFileSync(sample, makeToneWav(2));

const config = loadConfig({
  HOST: "127.0.0.1",
  PORT: 8787,
  LIBRARY_PATH: library,
  SLSKD_COMPLETED_PATH: incoming,
  STAGING_DIR: staging,
  QUARANTINE_DIR: quarantine,
  DATA_DIR: dataDir,
  SLSKD_URL: "http://127.0.0.1:9",
  SLSKD_API_KEY: "e2e",
});

const slskd = new FakeSlskdClient(
  [{ username: "peer", filename: "Test\\Missing Track.wav", size: 1000, length: 2, speed: 99 }],
  "Missing Track.wav",
);
const enqueue = slskd.download.bind(slskd);
slskd.download = async (username, filename, size) => {
  await enqueue(username, filename, size);
  const destName = filename.includes("Missing B") ? "Missing B.wav" : "Missing Track.wav";
  copyFileSync(sample, join(incoming, destName));
};

/** Covers served as bytes from /api/art — no external network. */
const artFile = (mbid: string) => ({
  body: Buffer.from(coverSvg(mbid)),
  contentType: "image/svg+xml",
  rel: `e2e/${mbid}.svg`,
});
const art = {
  coverForRelease: async (mbid: string) => `/api/art/release/${mbid}`,
  coverForReleaseGroup: async (mbid: string) => `/api/art/release-group/${mbid}`,
  getRelease: async (mbid: string) => artFile(mbid),
  getReleaseGroup: async (mbid: string) => artFile(mbid),
  getArtist: async (mbid: string) => artFile(mbid),
} as unknown as ArtworkService;

const mb = new FakeMusicBrainz(buildCatalog());
const lastfm = new FakeLastFm({
  similarArtists: {
    "*": [
      { name: "Kindred Band", mbid: "kindred-1", match: 0.8, imageUrl: "/e2e/art/kindred.svg" },
      { name: "Nearby Act", mbid: "nearby-1", match: 0.55, imageUrl: "/e2e/art/nearby.svg" },
      { name: "Obscure Act", mbid: "obscure-1", match: 0.03, imageUrl: "/e2e/art/obscure.svg" },
    ],
    "test artist": [
      { name: "Kindred Band", mbid: "kindred-1", match: 0.8, imageUrl: "/e2e/art/kindred.svg" },
      { name: "Obscure Act", mbid: "obscure-1", match: 0.03, imageUrl: null },
    ],
  },
  similarAlbums: {
    "player artist|playable album": [
      { name: "Cousin Album", artist: "Player Artist", mbid: "cousin-rg", match: 0.6, imageUrl: null },
    ],
  },
  tags: { "*": ["rock", "energetic"] },
  listeners: { "test artist": 800, "player artist": 50000, "pager band": 12000 },
  similarTracks: {
    "player artist|playable 1": [
      { name: "Sibling Song", artist: "Player Artist", mbid: "sib-1", match: 0.7, durationSec: 2 },
    ],
    "player artist|long song": [
      { name: "Sibling Song", artist: "Player Artist", mbid: "sib-1", match: 0.7, durationSec: 2 },
    ],
  },
});


const { app, services, mountStatic } = await createApp({
  config,
  mb,
  lastfm,
  slskd,
  art,
  skipWatch: true,
  skipInitialScan: true,
  skipStatic: true,
});

seedLibrary(services.db, library);
services.db
  .prepare(
    `INSERT INTO settings (key, value) VALUES ('formats', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  )
  .run(JSON.stringify(["wav", "flac", "mp3_320", "mp3_256", "mp3_192"]));

app.get("/e2e/ids", (c) => c.json(IDS));
app.get("/e2e/art/:name", (c) => {
  c.header("Content-Type", "image/svg+xml");
  c.header("Cache-Control", "public, max-age=86400");
  return c.body(coverSvg(c.req.param("name")));
});
app.post("/e2e/reset", (c) => {
  resetState(services.db, library, incoming);
  mb.failNext(0);
  return c.json({ ok: true });
});
/** Makes the next `calls` MusicBrainz lookups answer "busy"; 0 ends the outage. */
app.post("/e2e/mb-fail", async (c) => {
  const { calls } = await c.req.json<{ calls: number }>();
  mb.failNext(calls);
  return c.json({ ok: true });
});

/** Plants a download job in a given state, for the monitor specs. */
app.post("/e2e/job", async (c) => {
  const job = await c.req.json<{
    id: string;
    recordingMbid: string;
    title: string;
    status: string;
    error?: string;
    progress?: number;
    nextSearchAt?: string | null;
    searchCount?: number;
  }>();
  insertJob(services.db, {
    id: job.id,
    recording_mbid: job.recordingMbid,
    title: job.title,
    artist: "Test Artist",
    status: job.status,
  });
  updateJob(services.db, job.id, {
    error: job.error ?? null,
    progress: job.progress ?? 0,
    next_search_at: job.nextSearchAt === undefined ? undefined : job.nextSearchAt,
    search_count: job.searchCount,
  });
  return c.json({ ok: true });
});

mountStatic();

serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 8787 }, () => {
  console.info("e2e server on :8787");
});
