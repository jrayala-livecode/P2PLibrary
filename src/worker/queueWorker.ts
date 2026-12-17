import { existsSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import type { Db } from "../db/client.js";
import type { AppConfig } from "../config.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import type { SlskdClient } from "../download/slskdClient.js";
import { rankCandidates } from "../download/ranker.js";
import { nextSearchAtSql, searchBackoffMs } from "../download/searchBackoff.js";
import { queryForAttempt } from "../download/searchQueries.js";
import { getJsonSetting } from "../db/repos/settings.js";
import { findByMbid } from "../db/repos/tracks.js";
import { getJob, listSearchable, requeueInterrupted, updateJob } from "../db/repos/jobs.js";
import { addEvent } from "../db/repos/events.js";
import { stagingPathFor } from "../validate/promote.js";
import { enqueueReleaseTracks } from "./albumEnqueue.js";
import { finishDownload } from "./finishDownload.js";

type ActiveDownload = {
  jobId: string;
  username: string;
  filename: string;
  transferId?: string;
  startedAt: number;
  lastProgress: number;
  lastProgressAt: number;
};

export class QueueWorker {
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private active = new Map<string, ActiveDownload>();

  constructor(
    private readonly db: Db,
    private readonly config: AppConfig,
    private readonly slskd: SlskdClient,
    private readonly mb: MusicBrainzClient,
  ) {}

  start(intervalMs = 2000) {
    if (this.timer) return;
    requeueInterrupted(this.db);
    this.timer = setInterval(() => void this.tick(), intervalMs);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.pollActive();
      await this.kickNext();
    } finally {
      this.busy = false;
    }
  }

  private formats() {
    return getJsonSetting(this.db, "formats", this.config.formats);
  }

  private minBitrate() {
    return getJsonSetting(this.db, "minBitrate", this.config.minBitrate);
  }

  private async kickNext() {
    const jobs = listSearchable(this.db);
    if (jobs.length === 0) return;
    if ([...this.active.values()].length >= 2) return;
    const job = jobs[0];
    await this.processJob(job.id);
  }

  /** After a miss: stay queued, next query + backoff. Never terminal for no_candidates. */
  private scheduleSearchRetry(jobId: string, searchCount: number) {
    const job = getJob(this.db, jobId);
    if (!job || job.status === "failed" || job.status === "ready") return;
    const delay = searchBackoffMs(searchCount);
    updateJob(this.db, jobId, {
      status: "queued",
      error: "no_candidates",
      progress: 0,
      attempt: 0,
      search_count: searchCount,
      next_search_at: nextSearchAtSql(Date.now(), delay),
    });
    addEvent(this.db, {
      job_id: jobId,
      recording_mbid: job.recording_mbid,
      type: "search_retry",
      message: `no candidates; next search in ${Math.round(delay / 1000)}s (count ${searchCount})`,
    });
  }

  private async processJob(jobId: string) {
    const job = getJob(this.db, jobId);
    if (!job || job.status !== "queued") return;
    if (findByMbid(this.db, job.recording_mbid)) {
      updateJob(this.db, jobId, {
        status: "ready",
        progress: 1,
        stream_url: `/api/media/${job.recording_mbid}`,
        error: null,
        next_search_at: null,
      });
      return;
    }

    const searchCount = job.search_count ?? 0;
    const query = queryForAttempt(
      { artist: job.artist, album: job.album, title: job.title },
      searchCount,
    );

    updateJob(this.db, jobId, {
      status: "searching",
      progress: 0.05,
      error: null,
      next_search_at: null,
    });
    addEvent(this.db, {
      job_id: jobId,
      recording_mbid: job.recording_mbid,
      type: "search",
      message: `searching slskd: ${query}`,
    });

    try {
      const { candidates } = await this.slskd.search(query);
      const latest = getJob(this.db, jobId);
      if (!latest || latest.status === "failed") return;
      const ranked = rankCandidates(candidates, {
        formats: this.formats(),
        minBitrate: this.minBitrate(),
        expectedDurationSec: latest.duration_sec,
      });
      const attempt = latest.attempt;
      const pick = ranked[attempt];
      if (!pick) {
        this.scheduleSearchRetry(jobId, searchCount + 1);
        return;
      }
      await this.slskd.download(pick.username, pick.filename, pick.size);
      if (getJob(this.db, jobId)?.status === "failed") return;
      updateJob(this.db, jobId, {
        status: "downloading",
        progress: 0.1,
        attempt: attempt + 1,
        error: null,
        next_search_at: null,
      });
      this.active.set(jobId, {
        jobId,
        username: pick.username,
        filename: pick.filename,
        startedAt: Date.now(),
        lastProgress: 0,
        lastProgressAt: Date.now(),
      });
    } catch (err) {
      // Network / slskd blips: keep looking after backoff.
      this.scheduleSearchRetry(jobId, searchCount + 1);
      addEvent(this.db, {
        job_id: jobId,
        recording_mbid: job.recording_mbid,
        type: "search_error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  private findCompletedFile(remoteFilename: string): string | null {
    const base = basename(remoteFilename.replace(/\\/g, "/"));
    const roots = [this.config.SLSKD_COMPLETED_PATH, this.config.STAGING_DIR];
    for (const root of roots) {
      if (!existsSync(root)) continue;
      const hit = this.findFileRecursive(root, base);
      if (hit) return hit;
    }
    return null;
  }

  private findFileRecursive(dir: string, name: string, depth = 0): string | null {
    if (depth > 6) return null;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isFile() && entry.name === name) return p;
      if (entry.isDirectory()) {
        const hit = this.findFileRecursive(p, name, depth + 1);
        if (hit) return hit;
      }
    }
    return null;
  }

  private async pollActive() {
    if (this.active.size === 0) return;
    const downloads = await this.slskd.listDownloads();
    for (const [jobId, active] of this.active) {
      const job = getJob(this.db, jobId);
      if (!job || job.status === "failed" || job.status === "ready") {
        this.active.delete(jobId);
        continue;
      }
      const match = downloads.find(
        (d) =>
          d.username === active.username &&
          (d.filename === active.filename ||
            basename(d.filename.replace(/\\/g, "/")) ===
              basename(active.filename.replace(/\\/g, "/"))),
      );
      const pct = match?.percentComplete ?? 0;
      if (pct > active.lastProgress) {
        active.lastProgress = pct;
        active.lastProgressAt = Date.now();
      }
      updateJob(this.db, jobId, {
        progress: Math.min(0.9, 0.1 + (pct / 100) * 0.8),
      });

      const completed =
        match?.state?.toLowerCase().includes("complete") ||
        pct >= 100 ||
        this.findCompletedFile(active.filename);

      if (Date.now() - active.lastProgressAt > this.config.stuckTimeoutMs && !completed) {
        if (match) await this.slskd.cancel(active.username, match.id);
        this.active.delete(jobId);
        if (job.attempt < this.config.maxAttempts) {
          updateJob(this.db, jobId, { status: "queued", error: "stuck_retry", next_search_at: null });
        } else {
          // Exhausted peers for this query — try a different query rather than dying.
          this.scheduleSearchRetry(jobId, (job.search_count ?? 0) + 1);
        }
        continue;
      }

      if (!completed) continue;

      const source =
        typeof completed === "string" ? completed : this.findCompletedFile(active.filename);
      this.active.delete(jobId);
      if (!source || !existsSync(source)) {
        const stagedGuess = stagingPathFor(this.config.STAGING_DIR, active.filename);
        if (existsSync(stagedGuess)) {
          await this.finishWithFile(jobId, stagedGuess);
        } else {
          this.scheduleSearchRetry(jobId, (job.search_count ?? 0) + 1);
        }
        continue;
      }
      await this.finishWithFile(jobId, source);
    }
  }

  async finishWithFile(jobId: string, sourcePath: string) {
    const deps = { db: this.db, config: this.config, mb: this.mb };
    const job = await finishDownload(deps, jobId, sourcePath);
    if (job?.release_mbid) {
      await this.enqueueAlbumRemainder(job.release_mbid, job.recording_mbid);
    }
  }

  async enqueueAlbumRemainder(releaseMbid: string, exceptMbid: string) {
    try {
      await enqueueReleaseTracks(this.db, this.mb, releaseMbid, { exceptMbid });
    } catch (err) {
      addEvent(this.db, {
        recording_mbid: exceptMbid,
        type: "album_enqueue_error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
