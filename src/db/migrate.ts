import type Database from "better-sqlite3";

function ensureColumn(db: Database.Database, table: string, column: string, type: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (cols.some((c) => c.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}

/** Columns added after the first release; schema.sql only creates missing tables. */
export function migrate(db: Database.Database) {
  ensureColumn(db, "tracks", "artist_mbid", "TEXT");
  ensureColumn(db, "playlist_tracks", "artist_mbid", "TEXT");
  ensureColumn(db, "playlist_tracks", "duration_sec", "INTEGER");
  ensureColumn(db, "jobs", "search_count", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "jobs", "next_search_at", "TEXT");
}
