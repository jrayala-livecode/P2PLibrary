import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "../../src/db/client.js";
import { upsertTrack } from "../../src/db/repos/tracks.js";
import { IDS } from "./catalog.js";
import { makeToneWav } from "./wav.js";

/** Rows without files behind them; the real files come on top. */
export const BULK_TRACKS = 4995;
const BULK_ALBUMS = 400;
const BULK_ARTISTS = 150;
const NAMES = [
  "Atlas", "Birch", "Cedar", "Delta", "Ember", "Fjord", "Grove", "Harbor", "Iris", "Juniper",
  "Kestrel", "Lumen", "Mesa", "Nimbus", "Onyx", "Prairie", "Quartz", "Raven", "Sable", "Tundra",
  "Umber", "Vesper", "Willow", "Xenon", "Yarrow", "Zephyr",
];

const pad = (n: number, width = 4) => String(n).padStart(width, "0");

type RealFile = { dir: [string, string]; file: string; seconds: number; row: Parameters<typeof upsertTrack>[1] };

/** Playable files: a loose track, a three-track album, a 30-second song and a half-owned album. */
function realFiles(library: string): RealFile[] {
  const at = (artist: string, album: string, file: string) => join(library, artist, album, file);
  const base = { status: "ready", format: "wav" } as const;
  return [
    {
      dir: ["Local Artist", "Local Album"],
      file: "Owned.wav",
      seconds: 2,
      row: { ...base, path: at("Local Artist", "Local Album", "Owned.wav"), recording_mbid: IDS.OWNED, title: "Owned Track", artist: "Local Artist", album: "Local Album", duration_sec: 2 },
    },
    {
      dir: ["Player Artist", "Singles"],
      file: "Long Song.wav",
      seconds: 30,
      row: { ...base, path: at("Player Artist", "Singles", "Long Song.wav"), recording_mbid: IDS.LONG, title: "Long Song", artist: "Player Artist", artist_mbid: IDS.ARTIST_PLAYER, album: "Singles", duration_sec: 30 },
    },
    ...IDS.PLAYABLE.map((id, i): RealFile => ({
      dir: ["Player Artist", "Playable Album"],
      file: `0${i + 1} Playable ${i + 1}.wav`,
      seconds: 2,
      row: { ...base, path: at("Player Artist", "Playable Album", `0${i + 1} Playable ${i + 1}.wav`), recording_mbid: id, release_mbid: IDS.PLAYABLE_RELEASE, title: `Playable ${i + 1}`, artist: "Player Artist", artist_mbid: IDS.ARTIST_PLAYER, album: "Playable Album", duration_sec: 2 },
    })),
    ...["Partial One", "Partial two!", "Bonus Take"].map((title, i): RealFile => ({
      dir: ["Partial Artist", "Partial Album"],
      file: `partial-${i + 1}.wav`,
      seconds: 2,
      row: { ...base, path: at("Partial Artist", "Partial Album", `partial-${i + 1}.wav`), recording_mbid: IDS.PARTIAL[i], release_mbid: IDS.PARTIAL_RELEASE, title, artist: "Partial Artist", artist_mbid: "artist-partial", album: "Partial Album", duration_sec: 2 },
    })),
  ];
}

export function seedLibrary(db: Db, library: string) {
  for (const f of realFiles(library)) {
    mkdirSync(join(library, ...f.dir), { recursive: true });
    writeFileSync(f.row.path, makeToneWav(f.seconds));
    upsertTrack(db, f.row);
  }
  db.transaction(() => {
    for (let i = 0; i < BULK_TRACKS; i++) {
      const album = Math.floor((i * BULK_ALBUMS) / BULK_TRACKS);
      const artist = Math.floor((album * BULK_ARTISTS) / BULK_ALBUMS);
      upsertTrack(db, {
        path: `/seed/${pad(i)}.flac`,
        recording_mbid: `seed-rec-${pad(i)}`,
        release_mbid: `seed-rel-${pad(album, 3)}`,
        title: `Seed Song ${pad(i)}`,
        artist: `${NAMES[artist % NAMES.length]} ${pad(artist, 3)}`,
        artist_mbid: `seed-art-${pad(artist, 3)}`,
        album: `Seed Album ${pad(album, 3)}`,
        duration_sec: 150 + (i % 120),
        status: "ready",
      });
    }
  })();
  // Older than the real files, so "recently added" leads with something playable.
  db.prepare(
    `UPDATE tracks SET created_at = datetime('now', '-30 days', '-' || id || ' seconds')
     WHERE path LIKE '/seed/%'`,
  ).run();
}

/** Puts everything a spec can change back to the seeded state. */
export function resetState(db: Db, library: string, incoming: string) {
  db.exec(
    `DELETE FROM playlist_tracks; DELETE FROM playlists; DELETE FROM play_history;
     DELETE FROM jobs; DELETE FROM review_items; DELETE FROM radio_tracks;
     DELETE FROM artist_tags; DELETE FROM settings WHERE key = 'radio_mode';`,
  );
  db.prepare("DELETE FROM tracks WHERE recording_mbid IN (?, ?, ?)").run(
    IDS.MISSING,
    IDS.MISSING_B,
    IDS.MISSING_PL,
  );
  rmSync(join(library, "Test Artist"), { recursive: true, force: true });
  rmSync(incoming, { recursive: true, force: true });
  mkdirSync(incoming, { recursive: true });
}
