import { mkdirSync, writeFileSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { loadConfig } from "../src/config.js";
import { createApp } from "../src/app.js";
import { FakeMusicBrainz } from "../src/discovery/musicbrainz.js";
import { FakeSlskdClient } from "../src/download/slskdClient.js";
import type { ArtworkService } from "../src/discovery/artwork.js";
import { scanLibrary } from "../src/library/scanner.js";

const root = join(process.cwd(), "data", "e2e");
if (existsSync(root)) rmSync(root, { recursive: true, force: true });
const library = join(root, "lib");
const incoming = join(root, "incoming");
const staging = join(root, "staging");
const quarantine = join(root, "quarantine");
const dataDir = join(root, "db");
for (const d of [library, incoming, staging, quarantine, dataDir]) mkdirSync(d, { recursive: true });

const wav = join(root, "sample.wav");
writeFileSync(wav, makeSilentWav(2));
mkdirSync(join(library, "Local Artist", "Local Album"), { recursive: true });
copyFileSync(wav, join(library, "Local Artist", "Local Album", "Owned.wav"));

const RELEASE = "00000000-0000-0000-0000-0000000000aa";
const OWNED = "00000000-0000-0000-0000-000000000001";
const MISSING = "00000000-0000-0000-0000-000000000002";
const MISSING_B = "00000000-0000-0000-0000-000000000003";
const MISSING_PL = "00000000-0000-0000-0000-000000000004";
const ARTIST = "artist-1";
const ARTIST_B = "artist-2";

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

const mb = new FakeMusicBrainz({
  artists: [
    {
      id: ARTIST,
      name: "Test Artist",
      score: 100,
      bio: "Test Artist is a fictional band used for e2e coverage of bios and suggestions.",
      imageUrl: "https://via.placeholder.com/300.png",
      suggested: [{ id: ARTIST_B, name: "Suggested Act" }],
    },
    { id: ARTIST_B, name: "Suggested Act", score: 90 },
  ],
  recordings: [
    {
      id: OWNED,
      title: "Owned Track",
      artist: "Local Artist",
      artistMbid: "local-1",
      lengthSec: 2,
      score: 100,
    },
    {
      id: MISSING,
      title: "Missing Track",
      artist: "Test Artist",
      artistMbid: ARTIST,
      lengthSec: 2,
      score: 100,
      releaseMbid: RELEASE,
    },
    {
      id: MISSING_B,
      title: "Missing B",
      artist: "Test Artist",
      artistMbid: ARTIST,
      lengthSec: 2,
      score: 100,
      releaseMbid: RELEASE,
    },
    {
      id: MISSING_PL,
      title: "Grey Song",
      artist: "Test Artist",
      artistMbid: ARTIST,
      lengthSec: 2,
      score: 100,
    },
  ],
  releases: {
    [RELEASE]: {
      id: RELEASE,
      title: "Test Album",
      artist: "Test Artist",
      artistMbid: ARTIST,
      releaseGroupMbid: RELEASE,
      tracks: [
        { recordingMbid: MISSING, title: "Missing Track", lengthSec: 2, position: 1 },
        { recordingMbid: MISSING_B, title: "Missing B", lengthSec: 2, position: 2 },
      ],
    },
  },
});

const slskd = new FakeSlskdClient(
  [
    {
      username: "peer",
      filename: "Test\\Missing Track.wav",
      size: 1000,
      length: 2,
      speed: 99,
    },
  ],
  "Missing Track.wav",
);
const orig = slskd.download.bind(slskd);
slskd.download = async (username, filename, size) => {
  await orig(username, filename, size);
  const destName = filename.includes("Missing B") ? "Missing B.wav" : "Missing Track.wav";
  copyFileSync(wav, join(incoming, destName));
};

const fakeArt = {
  coverForRelease: async () => "https://via.placeholder.com/250.png",
  coverForReleaseGroup: async () => "https://via.placeholder.com/250.png",
} as unknown as ArtworkService;

const { app, services, mountStatic } = await createApp({
  config,
  mb,
  slskd,
  art: fakeArt,
  skipWatch: true,
  skipInitialScan: true,
  skipStatic: true,
});

await scanLibrary(services.db, library);
services.db
  .prepare(
    `UPDATE tracks SET recording_mbid = ?, title = 'Owned Track', artist = 'Local Artist', album = 'Local Album', duration_sec = 2, status = 'ready'
     WHERE path LIKE '%Owned.wav'`,
  )
  .run(OWNED);

services.db
  .prepare(
    `INSERT INTO settings (key, value) VALUES ('formats', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  )
  .run(JSON.stringify(["wav", "flac", "mp3_320", "mp3_256", "mp3_192"]));

app.get("/e2e/ids", (c) =>
  c.json({ OWNED, MISSING, MISSING_B, MISSING_PL, RELEASE, ARTIST, ARTIST_B }),
);

mountStatic();

serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 8787 }, () => {
  console.info("e2e server on :8787");
});

function makeSilentWav(seconds: number): Buffer {
  const sampleRate = 8000;
  const numSamples = sampleRate * seconds;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}
