import { describe, expect, it } from "vitest";
import { monitorDownloads } from "../../src/catalog/downloadMonitor.js";
import type { JobRow } from "../../src/db/repos/jobs.js";
import { diskLevel, failureText, percent, statusText } from "../../src/ui/lib/downloadText.js";
import { ago, bytes } from "../../src/ui/lib/format.js";

let n = 0;
const job = (recording: string, status: string, error: string | null = null): JobRow => ({
  id: `job-${++n}`,
  recording_mbid: recording,
  release_mbid: null,
  title: recording,
  artist: "Band",
  album: null,
  duration_sec: 100,
  priority: 50,
  status,
  progress: 0.5,
  stream_url: null,
  error,
  slskd_search_id: null,
  attempt: 0,
  search_count: 0,
  next_search_at: null,
  created_at: "2026-12-16 18:00:00",
  updated_at: "2026-12-16 18:30:00",
});

describe("monitorDownloads", () => {
  it("lists running downloads before the ones that wait", () => {
    const view = monitorDownloads(
      [job("a", "queued"), job("b", "downloading"), job("c", "queued"), job("d", "searching")],
      [],
    );
    expect(view.active.map((d) => d.recordingMbid)).toEqual(["b", "d", "a", "c"]);
  });

  it("shows each song once: the newest outcome wins and a running retry hides a failure", () => {
    const view = monitorDownloads(
      [job("retrying", "searching")],
      [
        job("fixed", "ready"),
        job("fixed", "failed", "no_candidates"),
        job("retrying", "failed", "no_candidates"),
        job("broken", "failed", "stuck_timeout"),
        job("broken", "failed", "no_candidates"),
      ],
    );
    expect(view.finished.map((d) => d.recordingMbid)).toEqual(["fixed"]);
    expect(view.failed.map((d) => [d.recordingMbid, d.error])).toEqual([["broken", "stuck_timeout"]]);
    expect(view.finished[0].endedAt).toBe("2026-12-16T18:30:00Z");
  });
});

describe("download wording", () => {
  it("describes each state in plain words", () => {
    expect(statusText({ status: "queued", progress: 0, error: null })).toBe("Waiting for its turn");
    expect(statusText({ status: "queued", progress: 0, error: "no_candidates" })).toContain(
      "try another search",
    );
    expect(statusText({ status: "searching", progress: 0.05, error: null })).toContain("Looking for it");
    expect(statusText({ status: "downloading", progress: 0.5, error: null })).toBe("Downloading · 50%");
    expect(statusText({ status: "validating", progress: 0.9, error: null })).toContain("Checking");
  });

  it("maps the job progress to the share of the file transferred", () => {
    expect([percent(0.05), percent(0.1), percent(0.9), percent(1)]).toEqual([0, 0, 100, 100]);
  });

  it("explains failures without error codes", () => {
    expect(failureText("cancelled")).toContain("Stopped looking");
    expect(failureText("no_candidates")).toContain("Nobody on Soulseek");
    expect(failureText("duration_mismatch_expected_64_got_90")).toContain("different version");
    expect(failureText("stuck_timeout")).toContain("stopped");
    expect(failureText("ECONNRESET")).toBe("Something went wrong.");
    expect(failureText(null)).toBe("Something went wrong.");
  });

  it("warns as the disk fills up", () => {
    expect(diskLevel(500, 1000)).toBe("ok");
    expect(diskLevel(90, 1000)).toBe("low");
    expect(diskLevel(10, 1000)).toBe("full");
    expect(diskLevel(0, 0)).toBe("ok");
  });

  it("formats sizes and ages", () => {
    expect(bytes(512)).toBe("512 B");
    expect(bytes(300 * 1024 ** 2)).toBe("300 MB");
    expect(bytes(1.5 * 1024 ** 3)).toBe("1.5 GB");
    expect(bytes(250 * 1024 ** 3)).toBe("250 GB");
    expect(bytes(1.82 * 1024 ** 4)).toBe("1.8 TB");
    const now = Date.parse("2026-12-16T19:00:00Z");
    expect(ago("2026-12-16T18:59:40Z", now)).toBe("just now");
    expect(ago("2026-12-16T18:55:00Z", now)).toBe("5 minutes ago");
    expect(ago("2026-12-16T16:00:00Z", now)).toBe("3 hours ago");
  });
});
