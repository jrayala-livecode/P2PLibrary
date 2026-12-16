import type { JobRow } from "../db/repos/jobs.js";
import { downloadItemFromJob, type DownloadItem } from "./libraryItems.js";

/** A download that has ended, with the moment it did. */
export type EndedDownload = DownloadItem & { endedAt: string };

export type MonitorDownloads = {
  /** Running first, then the ones waiting their turn, in the order they will start. */
  active: DownloadItem[];
  failed: EndedDownload[];
  finished: EndedDownload[];
};

const RUNNING = new Set(["searching", "downloading", "validating"]);

/** SQLite's UTC "YYYY-MM-DD HH:MM:SS" as an ISO instant. */
const iso = (sqlite: string) => `${sqlite.replace(" ", "T")}Z`;

/**
 * What the download monitor lists. Each song appears once: a retry that is running or has
 * succeeded hides the earlier failure. `ended` must be newest first.
 */
export function monitorDownloads(active: JobRow[], ended: JobRow[]): MonitorDownloads {
  const running = active.filter((j) => RUNNING.has(j.status));
  const waiting = active.filter((j) => !RUNNING.has(j.status));
  const seen = new Set(active.map((j) => j.recording_mbid));
  const out: MonitorDownloads = {
    active: [...running, ...waiting].map(downloadItemFromJob),
    failed: [],
    finished: [],
  };
  for (const job of ended) {
    if (seen.has(job.recording_mbid)) continue;
    seen.add(job.recording_mbid);
    const item = { ...downloadItemFromJob(job), endedAt: iso(job.updated_at) };
    (job.status === "failed" ? out.failed : out.finished).push(item);
  }
  return out;
}
