import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../../src/db/client.js";
import { insertJob, updateJob } from "../../src/db/repos/jobs.js";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import {
  albumAvailability,
  availabilityFor,
  availabilityForMany,
  enrichTracks,
} from "../../src/catalog/availability.js";

describe("availabilityForMany", () => {
  let dir: string;
  let db: ReturnType<typeof openDb>;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "p2p-av-"));
    db = openDb(join(dir, "t.db"));
    upsertTrack(db, { path: "/m/owned.flac", recording_mbid: "owned", status: "ready" });
    insertJob(db, { id: "j-queued", recording_mbid: "queued", status: "queued" });
    insertJob(db, { id: "j-dl", recording_mbid: "downloading", status: "queued" });
    updateJob(db, "j-dl", { status: "downloading", progress: 0.4 });
    insertJob(db, { id: "j-search", recording_mbid: "searching", status: "queued" });
    updateJob(db, "j-search", { status: "searching" });
    insertJob(db, { id: "j-failed", recording_mbid: "failed", status: "queued" });
    updateJob(db, "j-failed", { status: "failed", error: "no_candidates" });
  });

  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("classifies every state in one call", () => {
    const info = availabilityForMany(db, [
      "owned",
      "queued",
      "downloading",
      "searching",
      "failed",
      "unknown",
    ]);
    expect(info.get("owned")).toEqual({ availability: "owned", jobId: null, progress: null });
    expect(info.get("queued")).toMatchObject({ availability: "queued", jobId: "j-queued" });
    expect(info.get("downloading")).toMatchObject({
      availability: "downloading",
      jobId: "j-dl",
      progress: 0.4,
    });
    expect(info.get("searching")?.availability).toBe("downloading");
    expect(info.get("failed")).toMatchObject({ availability: "failed", jobId: "j-failed" });
    expect(info.has("unknown")).toBe(false);
    expect(availabilityFor(db, "unknown").availability).toBe("missing");
  });

  it("prefers a running retry over an earlier failure", () => {
    insertJob(db, { id: "j-retry", recording_mbid: "failed", status: "queued" });
    expect(availabilityFor(db, "failed")).toMatchObject({ availability: "queued", jobId: "j-retry" });
  });

  it("treats a ready file as owned even when a failed job exists", () => {
    upsertTrack(db, { path: "/m/failed.flac", recording_mbid: "failed", status: "ready" });
    expect(availabilityFor(db, "failed").availability).toBe("owned");
  });

  it("handles more ids than one SQL statement allows", () => {
    const ids = Array.from({ length: 1500 }, (_, i) => `bulk-${i}`);
    db.transaction(() => {
      for (const id of ids.slice(0, 700)) {
        upsertTrack(db, { path: `/m/${id}.flac`, recording_mbid: id, status: "ready" });
      }
    })();
    const info = availabilityForMany(db, ids);
    expect([...info.values()].filter((v) => v.availability === "owned")).toHaveLength(700);
  });

  it("enriches tracks in order and derives cover URLs", () => {
    const [a, b, c] = enrichTracks(db, [
      { recordingMbid: "owned", title: "A", artistName: "X", releaseMbid: "rel-1" },
      { recordingMbid: "unknown", title: "B", artistName: "X", releaseGroupMbid: "rg-1" },
      { recordingMbid: "queued", title: "C", artistName: "X", coverUrl: null },
    ]);
    expect(a).toMatchObject({ availability: "owned", coverUrl: "/api/art/release/rel-1" });
    expect(b).toMatchObject({ availability: "missing", coverUrl: "/api/art/release-group/rg-1" });
    expect(c).toMatchObject({ availability: "queued", coverUrl: null });
  });

  it("derives album availability from counts", () => {
    expect(albumAvailability(0, 10)).toBe("missing");
    expect(albumAvailability(3, 10)).toBe("partial");
    expect(albumAvailability(10, 10)).toBe("owned");
    expect(albumAvailability(0, 0)).toBe("missing");
  });
});
