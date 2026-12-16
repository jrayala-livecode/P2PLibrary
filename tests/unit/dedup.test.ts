import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../../src/db/client.js";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import { FakeMusicBrainz } from "../../src/discovery/musicbrainz.js";
import { resolvePlay } from "../../src/playback/resolver.js";

describe("MBID dedup", () => {
  let dir: string;
  let db: ReturnType<typeof openDb>;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "p2p-"));
    db = openDb(join(dir, "t.db"));
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("plays local track without enqueue", async () => {
    upsertTrack(db, {
      path: "/tmp/x.flac",
      recording_mbid: "rec-1",
      title: "T",
      status: "ready",
    });
    const mb = new FakeMusicBrainz();
    const a = await resolvePlay(db, mb, { recordingMbid: "rec-1" });
    const b = await resolvePlay(db, mb, { recordingMbid: "rec-1" });
    expect(a.status).toBe("ready");
    expect(b.status).toBe("ready");
    const jobs = db.prepare("SELECT COUNT(*) AS c FROM jobs").get() as { c: number };
    expect(jobs.c).toBe(0);
  });

  it("reuses in-flight job instead of duplicating", async () => {
    const mb = new FakeMusicBrainz({
      recordings: [{ id: "rec-2", title: "X", artist: "A", lengthSec: 10, score: 100 }],
    });
    const first = await resolvePlay(db, mb, { recordingMbid: "rec-2" });
    const second = await resolvePlay(db, mb, { recordingMbid: "rec-2" });
    expect(first.status).toBe("queued");
    expect(second.jobId).toBe(first.jobId);
    const jobs = db.prepare("SELECT COUNT(*) AS c FROM jobs").get() as { c: number };
    expect(jobs.c).toBe(1);
  });
});
