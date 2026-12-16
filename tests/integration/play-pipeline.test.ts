import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../../src/db/client.js";
import { loadConfig } from "../../src/config.js";
import { FakeMusicBrainz } from "../../src/discovery/musicbrainz.js";
import { FakeSlskdClient } from "../../src/download/slskdClient.js";
import { QueueWorker } from "../../src/worker/queueWorker.js";
import { resolvePlay } from "../../src/playback/resolver.js";
import { findByMbid } from "../../src/db/repos/tracks.js";
import { listJobs } from "../../src/db/repos/jobs.js";

const RELEASE = "rel-1";
const TRACK_A = "rec-a";
const TRACK_B = "rec-b";

describe("play pipeline", () => {
  let root: string;
  let db: ReturnType<typeof openDb>;
  let worker: QueueWorker;
  let slskd: FakeSlskdClient;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "p2p-int-"));
    const library = join(root, "lib");
    const incoming = join(root, "incoming");
    const staging = join(root, "staging");
    const quarantine = join(root, "quarantine");
    const data = join(root, "data");
    for (const d of [library, incoming, staging, quarantine, data]) mkdirSync(d, { recursive: true });

    // minimal valid WAV 1 second silence-ish (44 bytes header + samples)
    const wav = join(root, "sample.wav");
    writeFileSync(wav, makeSilentWav(2));

    db = openDb(join(data, "t.db"));
    const config = loadConfig({
      LIBRARY_PATH: library,
      SLSKD_COMPLETED_PATH: incoming,
      STAGING_DIR: staging,
      QUARANTINE_DIR: quarantine,
      DATA_DIR: data,
      SLSKD_URL: "http://127.0.0.1:9",
      SLSKD_API_KEY: "x",
    });
    // force wav into formats for test
    db.prepare(
      `INSERT INTO settings (key, value) VALUES ('formats', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run(JSON.stringify(["wav", "flac", "mp3_320"]));

    slskd = new FakeSlskdClient(
      [
        {
          username: "peer",
          filename: "Album\\track.wav",
          size: 1000,
          length: 2,
          bitrate: null,
          speed: 100,
        },
      ],
      "track.wav",
    );
    // when download is called, place file in incoming
    const orig = slskd.download.bind(slskd);
    slskd.download = async (username, filename, size) => {
      await orig(username, filename, size);
      copyFileSync(wav, join(incoming, "track.wav"));
    };

    const mb = new FakeMusicBrainz({
      recordings: [
        { id: TRACK_A, title: "One", artist: "Artist", lengthSec: 2, score: 100 },
        { id: TRACK_B, title: "Two", artist: "Artist", lengthSec: 2, score: 100 },
      ],
      releases: {
        [RELEASE]: {
          id: RELEASE,
          title: "Album",
          artist: "Artist",
          tracks: [
            { recordingMbid: TRACK_A, title: "One", lengthSec: 2, position: 1 },
            { recordingMbid: TRACK_B, title: "Two", lengthSec: 2, position: 2 },
          ],
        },
      },
    });

    worker = new QueueWorker(db, config, slskd, mb);
  });

  afterEach(() => {
    worker.stop();
    db.close();
    rmSync(root, { recursive: true, force: true });
  });

  it("requeues a job that a restart left mid-search", async () => {
    await resolvePlay(db, worker["mb"], { recordingMbid: TRACK_A });
    const [job] = listJobs(db);
    db.prepare("UPDATE jobs SET status = 'searching' WHERE id = ?").run(job.id);
    worker.start(60_000);
    worker.stop();
    expect(listJobs(db)[0]).toMatchObject({ id: job.id, status: "queued", error: null });
  });

  it("downloads once, validates duration, promotes, enqueues album remainder, dedupes", async () => {
    const mb = new FakeMusicBrainz({
      recordings: [
        { id: TRACK_A, title: "One", artist: "Artist", lengthSec: 2, score: 100 },
        { id: TRACK_B, title: "Two", artist: "Artist", lengthSec: 2, score: 100 },
      ],
      releases: {
        [RELEASE]: {
          id: RELEASE,
          title: "Album",
          artist: "Artist",
          tracks: [
            { recordingMbid: TRACK_A, title: "One", lengthSec: 2, position: 1 },
            { recordingMbid: TRACK_B, title: "Two", lengthSec: 2, position: 2 },
          ],
        },
      },
    });

    const play = await resolvePlay(db, mb, {
      recordingMbid: TRACK_A,
      releaseMbid: RELEASE,
    });
    expect(play.status).toBe("queued");

    await worker.tick(); // start search/download
    await worker.tick(); // poll complete + validate
    await worker.tick();

    const track = findByMbid(db, TRACK_A);
    expect(track).toBeTruthy();
    expect(existsSync(track!.path)).toBe(true);

    const again = await resolvePlay(db, mb, { recordingMbid: TRACK_A, releaseMbid: RELEASE });
    expect(again.status).toBe("ready");
    const jobsForA = listJobs(db).filter((j) => j.recording_mbid === TRACK_A);
    expect(jobsForA).toHaveLength(1);
    expect(slskd.searches).toBeGreaterThanOrEqual(1);

    const jobs = listJobs(db);
    expect(
      jobs.some(
        (j) =>
          j.recording_mbid === TRACK_B &&
          ["queued", "searching", "downloading", "validating", "ready"].includes(j.status),
      ),
    ).toBe(true);
  });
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
