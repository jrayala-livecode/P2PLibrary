PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recording_mbid TEXT UNIQUE,
  release_mbid TEXT,
  path TEXT UNIQUE NOT NULL,
  title TEXT,
  artist TEXT,
  artist_mbid TEXT,
  album TEXT,
  duration_sec INTEGER,
  format TEXT,
  bitrate INTEGER,
  size INTEGER,
  mtime_ms INTEGER,
  status TEXT NOT NULL DEFAULT 'ready',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tracks_mbid ON tracks(recording_mbid);
CREATE INDEX IF NOT EXISTS idx_tracks_release ON tracks(release_mbid);
CREATE INDEX IF NOT EXISTS idx_tracks_sort
  ON tracks(status, artist COLLATE NOCASE, album COLLATE NOCASE, title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_tracks_created ON tracks(created_at);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  recording_mbid TEXT NOT NULL,
  release_mbid TEXT,
  title TEXT,
  artist TEXT,
  album TEXT,
  duration_sec INTEGER,
  priority INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL,
  progress REAL NOT NULL DEFAULT 0,
  stream_url TEXT,
  error TEXT,
  slskd_search_id TEXT,
  attempt INTEGER NOT NULL DEFAULT 0,
  search_count INTEGER NOT NULL DEFAULT 0,
  next_search_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_jobs_mbid ON jobs(recording_mbid);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

CREATE TABLE IF NOT EXISTS review_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL,
  suggested_mbid TEXT,
  title TEXT,
  artist TEXT,
  album TEXT,
  duration_sec INTEGER,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mb_cache (
  cache_key TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT,
  recording_mbid TEXT,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id TEXT NOT NULL,
  recording_mbid TEXT NOT NULL,
  release_mbid TEXT,
  title TEXT,
  artist_name TEXT,
  artist_mbid TEXT,
  duration_sec INTEGER,
  position INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, recording_mbid),
  FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_playlist_tracks_pos ON playlist_tracks(playlist_id, position);

CREATE TABLE IF NOT EXISTS play_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recording_mbid TEXT NOT NULL,
  played_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_play_history_mbid ON play_history(recording_mbid);

CREATE TABLE IF NOT EXISTS radio_tracks (
  position INTEGER PRIMARY KEY,
  recording_mbid TEXT NOT NULL,
  release_mbid TEXT,
  title TEXT,
  artist_name TEXT,
  artist_mbid TEXT,
  album_title TEXT,
  duration_sec INTEGER,
  slot TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS artist_tags (
  artist_key TEXT PRIMARY KEY,
  tags_json TEXT NOT NULL,
  listeners INTEGER,
  fetched_at INTEGER NOT NULL
);
