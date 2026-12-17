import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../../src/app.js";
import { loadConfig } from "../../src/config.js";
import type { ArtworkService } from "../../src/discovery/artwork.js";
import { FakeMusicBrainz } from "../../src/discovery/musicbrainz.js";
import type { FakeMbData } from "../../src/discovery/fakeMusicBrainz.js";
import { FakeLastFm, type FakeLfData } from "../../src/discovery/fakeLastFm.js";
import { FakeSlskdClient } from "../../src/download/slskdClient.js";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import type { Db } from "../../src/db/client.js";

export const fakeArt = {
  coverForRelease: async (mbid: string) => `https://img.test/release/${mbid}.jpg`,
  coverForReleaseGroup: async () => null,
} as unknown as ArtworkService;

/** App wired to fakes on a throwaway SQLite file; no worker, watcher or static files. */
export async function createTestApp(mbData: FakeMbData = {}, lfData: FakeLfData = {}) {
  const root = mkdtempSync(join(tmpdir(), "p2p-app-"));
  const dirs = ["lib", "incoming", "staging", "quarantine", "data"].map((d) => join(root, d));
  for (const d of dirs) mkdirSync(d, { recursive: true });
  const config = loadConfig({
    LIBRARY_PATH: dirs[0],
    SLSKD_COMPLETED_PATH: dirs[1],
    STAGING_DIR: dirs[2],
    QUARANTINE_DIR: dirs[3],
    DATA_DIR: dirs[4],
    SLSKD_URL: "http://127.0.0.1:9",
    SLSKD_API_KEY: "x",
  });
  const mb = new FakeMusicBrainz(mbData);
  const lastfm = new FakeLastFm(lfData);
  const created = await createApp({
    config,
    mb,
    lastfm,
    slskd: new FakeSlskdClient([], "none.wav"),
    art: fakeArt,
    skipWorker: true,
    skipWatch: true,
    skipInitialScan: true,
    skipStatic: true,
  });
  // Routes kick the worker after queuing; keep jobs queued so tests see a stable state.
  created.services.worker.tick = async () => {};
  return {
    app: created.app,
    db: created.services.db,
    mb,
    lastfm,
    scrobble: created.services.scrobble,
    get: async <T = any>(path: string) => (await created.app.request(path)).json() as Promise<T>,
    send: (method: string, path: string, body?: unknown) =>
      created.app.request(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    async close() {
      await created.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

/** Inserts `count` owned tracks spread over albums of 10 and artists of 30. */
export function seedTracks(db: Db, count: number) {
  const pad = (n: number, width = 4) => String(n).padStart(width, "0");
  db.transaction(() => {
    for (let i = 0; i < count; i++) {
      const artist = Math.floor(i / 30);
      const album = Math.floor(i / 10);
      upsertTrack(db, {
        path: `/music/${pad(i)}.flac`,
        recording_mbid: `rec-${pad(i)}`,
        release_mbid: `rel-${pad(album)}`,
        title: `Song ${pad(i)}`,
        artist: `Artist ${pad(artist, 3)}`,
        artist_mbid: `art-${pad(artist, 3)}`,
        album: `Album ${pad(album)}`,
        duration_sec: 180 + (i % 60),
        status: "ready",
      });
    }
  })();
}
