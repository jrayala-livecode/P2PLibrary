import type { Db } from "../db/client.js";
import {
  listRadio,
  radioMode,
  replaceRadio,
  setRadioMode,
  type RadioInput,
} from "../db/repos/radio.js";
import { ownedMbids } from "../db/repos/tracks.js";
import { enrichTracks } from "../catalog/availability.js";
import type { TrackItem } from "../catalog/items.js";
import type { LastFmClient } from "../discovery/lastfm.js";
import type { MusicBrainzClient } from "../discovery/musicbrainz.js";
import { downloadPool, seedTrack, taggedOwned } from "./pool.js";
import { pickDownload, pickOwned, type PickTrack, type RadioMode } from "./pick.js";
import { TagBook } from "./tags.js";

const BODY = 8;

export type QueueDownload = (input: {
  recordingMbid: string;
  releaseMbid?: string | null;
}) => Promise<void>;

const toInput = (track: PickTrack, slot: RadioInput["slot"]): RadioInput => ({
  recording_mbid: track.recordingMbid,
  release_mbid: track.releaseMbid,
  title: track.title,
  artist_name: track.artistName,
  artist_mbid: track.artistMbid,
  album_title: track.albumTitle,
  duration_sec: track.durationSec,
  slot,
});

export class RadioService {
  private readonly tags: TagBook;

  constructor(
    private readonly db: Db,
    lastfm: LastFmClient,
    private readonly mb: MusicBrainzClient,
    private readonly queueDownload: QueueDownload,
  ) {
    this.tags = new TagBook(db, lastfm, mb);
  }

  state(): { mode: RadioMode; items: TrackItem[] } {
    const rows = listRadio(this.db);
    return {
      mode: radioMode(this.db),
      items: enrichTracks(
        this.db,
        rows.map((r) => ({
          recordingMbid: r.recording_mbid,
          title: r.title ?? "Untitled",
          artistName: r.artist_name ?? "Unknown",
          artistMbid: r.artist_mbid,
          releaseMbid: r.release_mbid,
          albumTitle: r.album_title,
          durationSec: r.duration_sec,
          coverUrl: r.release_mbid ? `/api/art/release/${r.release_mbid}` : null,
        })),
      ),
    };
  }

  setMode(mode: RadioMode) {
    setRadioMode(this.db, mode);
    return this.state();
  }

  async start(hint?: { recordingMbid?: string; artist?: string; title?: string }) {
    const seed = seedTrack(this.db, hint);
    if (!seed) {
      replaceRadio(this.db, []);
      return this.state();
    }
    const mode = radioMode(this.db);
    const seedTags = await this.tags.track(seed.artist, seed.title, seed.artistMbid);
    const owned = await taggedOwned(this.db, this.tags);
    const body = pickOwned(mode, seedTags, owned, {
      count: BODY,
      used: new Set([seed.recordingMbid]),
      lastArtist: seed.artistMbid || seed.artist,
    });
    const rows = body.map((t) => toInput(t, "owned"));
    const download = await this.downloadSlot(mode, seedTags, seed.artistMbid, rows);
    if (download) rows.push(download);
    replaceRadio(this.db, rows);
    return this.state();
  }

  /** Drops the song that just finished or was skipped, then refills. */
  async advance(recordingMbid: string) {
    const kept = listRadio(this.db).filter((r) => r.recording_mbid !== recordingMbid);
    const mode = radioMode(this.db);
    const owned = ownedMbids(
      this.db,
      kept.map((r) => r.recording_mbid),
    );
    const rows: RadioInput[] = kept
      .filter((r) => r.slot === "download" || owned.has(r.recording_mbid))
      .map((r) => ({
        recording_mbid: r.recording_mbid,
        release_mbid: r.release_mbid,
        title: r.title,
        artist_name: r.artist_name,
        artist_mbid: r.artist_mbid,
        album_title: r.album_title,
        duration_sec: r.duration_sec,
        slot: owned.has(r.recording_mbid) ? "owned" : "download",
      }));
    const bodyCount = rows.filter((r) => r.slot === "owned").length;
    if (bodyCount < BODY) {
      const seed = rows[0];
      const seedTags = seed
        ? await this.tags.track(seed.artist_name ?? "", seed.title ?? "", seed.artist_mbid)
        : [];
      const pool = await taggedOwned(this.db, this.tags);
      const extra = pickOwned(mode, seedTags, pool, {
        count: BODY - bodyCount,
        used: new Set(rows.map((r) => r.recording_mbid)),
        lastArtist: rows.at(-1)?.artist_mbid || rows.at(-1)?.artist_name || null,
      });
      rows.push(...extra.map((t) => toInput(t, "owned")));
    }
    const keptDownload = rows.find((r) => r.slot === "download" && !owned.has(r.recording_mbid));
    const body = rows.filter((r) => r.slot !== "download" || owned.has(r.recording_mbid));
    if (keptDownload) body.push(keptDownload);
    else {
      const last = body.at(-1);
      const seedTags = last
        ? await this.tags.artist(last.artist_name ?? "", last.artist_mbid)
        : { tags: [] as string[] };
      const download = await this.downloadSlot(
        mode,
        seedTags.tags,
        last?.artist_mbid ?? null,
        body,
      );
      if (download) body.push(download);
    }
    replaceRadio(this.db, body);
    return this.state();
  }

  private async downloadSlot(
    mode: RadioMode,
    seedTags: string[],
    artistMbid: string | null,
    rows: RadioInput[],
  ): Promise<RadioInput | null> {
    const pool = await downloadPool(this.db, this.mb, this.tags, artistMbid);
    const pick = pickDownload(mode, seedTags, pool, {
      used: new Set(rows.map((r) => r.recording_mbid)),
      lastArtist: rows.at(-1)?.artist_mbid || rows.at(-1)?.artist_name || null,
    });
    if (!pick) return null;
    await this.queueDownload({ recordingMbid: pick.recordingMbid, releaseMbid: pick.releaseMbid });
    return toInput(pick, "download");
  }
}
