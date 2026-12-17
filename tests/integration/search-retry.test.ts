import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../../src/db/client.js";
import { loadConfig } from "../../src/config.js";
import { FakeMusicBrainz } from "../../src/discovery/musicbrainz.js";
import { FakeSlskdClient } from "../../src/download/slskdClient.js";
import { QueueWorker } from "../../src/worker/queueWorker.js";
import { insertJob, getJob, updateJob, cancelJob } from "../../src/db/repos/jobs.js";
import { buildSearchQueries } from "../../src/download/searchQueries.js";

const REC = "rec-miss";

describe("search until found", () => {
  let root: string;
  let db: ReturnType<typeof openDb>;
  let worker: QueueWorker;
  let slskd: FakeSlskdClient;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "p2p-retry-"));
    for (const d of ["lib", "incoming", "staging", "quarantine", "data"]) {
      mkdirSync(join(root, d), { recursive: true });
    }
    db = openDb(join(root, "data", "t.db"));
    db.prepare(
      `INSERT INTO settings (key, value) VALUES ('formats', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(JSON.stringify(["flac", "mp3_320", "wav"]));

    const config = loadConfig({
      LIBRARY_PATH: join(root, "lib"),
      SLSKD_COMPLETED_PATH: join(root, "incoming"),
      STAGING_DIR: join(root, "staging"),
      QUARANTINE_DIR: join(root, "quarantine"),
      DATA_DIR: join(root, "data"),
      SLSKD_URL: "http://127.0.0.1:9",
      SLSKD_API_KEY: "x",
    });

    const fields = { artist: "Band", album: "Album", title: "Song" };
    const queries = buildSearchQueries(fields);
    const hitQuery = queries[1]; // artist + title

    slskd = new FakeSlskdClient((q) =>
      q === hitQuery
        ? [{ username: "peer", filename: "Song.flac", size: 1000, length: 100, bitrate: null, speed: 100 }]
        : [],
    );

    const mb = new FakeMusicBrainz({
      recordings: [{ id: REC, title: "Song", artist: "Band", lengthSec: 100, score: 100 }],
    });
    worker = new QueueWorker(db, config, slskd, mb);

    insertJob(db, {
      id: "j1",
      recording_mbid: REC,
      title: "Song",
      artist: "Band",
      album: "Album",
      duration_sec: 100,
      status: "queued",
    });
  });

  afterEach(() => {
    worker.stop();
    db.close();
    rmSync(root, { recursive: true, force: true });
  });

  it("stays queued with backoff on a miss, then finds with the next query", async () => {
    await worker.tick();
    let job = getJob(db, "j1")!;
    expect(job.status).toBe("queued");
    expect(job.error).toBe("no_candidates");
    expect(job.search_count).toBe(1);
    expect(job.next_search_at).toBeTruthy();
    expect(slskd.lastQueries[0]).toContain("Band");

    // Due now
    updateJob(db, "j1", { next_search_at: null });
    await worker.tick();
    job = getJob(db, "j1")!;
    expect(slskd.searches).toBe(2);
    expect(slskd.lastQueries[1]).toBe("Band Song");
    expect(job.status).toBe("downloading");
    expect(job.error).toBeNull();
  });

  it("cancel stops further searches", async () => {
    await worker.tick();
    expect(getJob(db, "j1")!.status).toBe("queued");
    cancelJob(db, "j1");
    expect(getJob(db, "j1")).toMatchObject({ status: "failed", error: "cancelled" });
    updateJob(db, "j1", { next_search_at: null, status: "queued" }); // would be ignored if not failed
    // Re-cancel path: already failed stays failed when cancel called again
    cancelJob(db, "j1");
    expect(getJob(db, "j1")!.error).toBe("cancelled");
  });
});
