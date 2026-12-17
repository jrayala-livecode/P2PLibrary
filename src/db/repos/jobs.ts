import type { Db } from "../client.js";

export type JobRow = {
  id: string;
  recording_mbid: string;
  release_mbid: string | null;
  title: string | null;
  artist: string | null;
  album: string | null;
  duration_sec: number | null;
  priority: number;
  status: string;
  progress: number;
  stream_url: string | null;
  error: string | null;
  slskd_search_id: string | null;
  attempt: number;
  search_count: number;
  next_search_at: string | null;
  created_at: string;
  updated_at: string;
};

export function getJob(db: Db, id: string): JobRow | undefined {
  return db.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as JobRow | undefined;
}

export function findActiveByMbid(db: Db, mbid: string): JobRow | undefined {
  return db
    .prepare(
      `SELECT * FROM jobs
       WHERE recording_mbid = ?
         AND status IN ('queued','searching','downloading','validating')
       ORDER BY priority ASC, created_at ASC LIMIT 1`,
    )
    .get(mbid) as JobRow | undefined;
}

export function listJobs(db: Db, limit = 100): JobRow[] {
  return db
    .prepare("SELECT * FROM jobs ORDER BY priority ASC, created_at DESC LIMIT ?")
    .all(limit) as JobRow[];
}

export function listQueued(db: Db): JobRow[] {
  return db
    .prepare(
      `SELECT * FROM jobs
       WHERE status IN ('queued','searching','downloading','validating')
       ORDER BY priority ASC, created_at ASC`,
    )
    .all() as JobRow[];
}

/** Queued jobs whose backoff has elapsed (or never set). */
export function listSearchable(db: Db): JobRow[] {
  return db
    .prepare(
      `SELECT * FROM jobs
       WHERE status = 'queued'
         AND (next_search_at IS NULL OR next_search_at <= datetime('now'))
       ORDER BY priority ASC, created_at ASC`,
    )
    .all() as JobRow[];
}

export function insertJob(
  db: Db,
  job: {
    id: string;
    recording_mbid: string;
    release_mbid?: string | null;
    title?: string | null;
    artist?: string | null;
    album?: string | null;
    duration_sec?: number | null;
    priority?: number;
    status?: string;
  },
): void {
  db.prepare(
    `INSERT INTO jobs (
      id, recording_mbid, release_mbid, title, artist, album, duration_sec,
      priority, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    job.id,
    job.recording_mbid,
    job.release_mbid ?? null,
    job.title ?? null,
    job.artist ?? null,
    job.album ?? null,
    job.duration_sec ?? null,
    job.priority ?? 100,
    job.status ?? "queued",
  );
}

export function updateJob(
  db: Db,
  id: string,
  patch: Partial<{
    status: string;
    progress: number;
    stream_url: string | null;
    error: string | null;
    slskd_search_id: string | null;
    attempt: number;
    search_count: number;
    next_search_at: string | null;
  }>,
): void {
  const current = getJob(db, id);
  if (!current) return;
  db.prepare(
    `UPDATE jobs SET
      status = ?, progress = ?, stream_url = ?, error = ?,
      slskd_search_id = ?, attempt = ?, search_count = ?, next_search_at = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    patch.status ?? current.status,
    patch.progress ?? current.progress,
    patch.stream_url === undefined ? current.stream_url : patch.stream_url,
    patch.error === undefined ? current.error : patch.error,
    patch.slskd_search_id === undefined ? current.slskd_search_id : patch.slskd_search_id,
    patch.attempt ?? current.attempt,
    patch.search_count ?? current.search_count ?? 0,
    patch.next_search_at === undefined ? current.next_search_at : patch.next_search_at,
    id,
  );
}

/** Stop looking: terminal cancel so the monitor can show it under Could not download. */
export function cancelJob(db: Db, id: string): JobRow | undefined {
  const job = getJob(db, id);
  if (!job) return undefined;
  if (["ready", "failed", "cancelled"].includes(job.status)) return job;
  updateJob(db, id, {
    status: "failed",
    error: "cancelled",
    progress: 1,
    next_search_at: null,
  });
  return getJob(db, id);
}

const IN_CHUNK = 400;

/** Active and failed jobs for a set of recordings, oldest first. */
export function jobsForMbids(db: Db, mbids: string[]): JobRow[] {
  const out: JobRow[] = [];
  for (let i = 0; i < mbids.length; i += IN_CHUNK) {
    const chunk = mbids.slice(i, i + IN_CHUNK);
    const placeholders = chunk.map(() => "?").join(",");
    const rows = db
      .prepare(
        `SELECT * FROM jobs
         WHERE recording_mbid IN (${placeholders})
           AND status IN ('queued','searching','downloading','validating','failed')
         ORDER BY updated_at ASC, created_at ASC`,
      )
      .all(...chunk) as JobRow[];
    out.push(...rows);
  }
  return out;
}

/** Jobs still running plus the ones that ended in the last two minutes. */
export function listDownloads(db: Db): JobRow[] {
  return db
    .prepare(
      `SELECT * FROM jobs
       WHERE status IN ('queued','searching','downloading','validating')
          OR updated_at >= datetime('now', '-120 seconds')
       ORDER BY priority ASC, created_at ASC LIMIT 200`,
    )
    .all() as JobRow[];
}

/**
 * Puts jobs a previous run left mid-flight back in the queue. Nothing tracks them after a
 * restart, so they would stay "searching" forever and block a new request for the song.
 * A download gets its attempt back, so the same peer is tried again.
 */
export function requeueInterrupted(db: Db): number {
  return db
    .prepare(
      `UPDATE jobs SET
         attempt = CASE WHEN status = 'downloading' THEN MAX(attempt - 1, 0) ELSE attempt END,
         status = 'queued', progress = 0, error = NULL, updated_at = datetime('now')
       WHERE status IN ('searching','downloading','validating')`,
    )
    .run().changes;
}

/** Jobs that finished or failed in the last `hours`, newest first. */
export function listEnded(db: Db, hours = 24, limit = 200): JobRow[] {
  return db
    .prepare(
      `SELECT * FROM jobs
       WHERE status IN ('ready','failed') AND updated_at >= datetime('now', ?)
       ORDER BY updated_at DESC, rowid DESC LIMIT ?`,
    )
    .all(`-${hours} hours`, limit) as JobRow[];
}
