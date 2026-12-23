import type { FakeMbData } from "../../src/discovery/fakeMusicBrainz.js";

/** Fixed ids the specs read from `/e2e/ids`. */
export const IDS = {
  RELEASE: "00000000-0000-0000-0000-0000000000aa",
  OWNED: "00000000-0000-0000-0000-000000000001",
  MISSING: "00000000-0000-0000-0000-000000000002",
  MISSING_B: "00000000-0000-0000-0000-000000000003",
  MISSING_PL: "00000000-0000-0000-0000-000000000004",
  LONG: "00000000-0000-0000-0000-000000000005",
  PLAYABLE_RELEASE: "00000000-0000-0000-0000-0000000000bb",
  PLAYABLE: [
    "00000000-0000-0000-0000-000000000011",
    "00000000-0000-0000-0000-000000000012",
    "00000000-0000-0000-0000-000000000013",
  ],
  /** Two songs owned (one as another recording), two missing, plus an owned bonus track. */
  PARTIAL_RELEASE: "00000000-0000-0000-0000-0000000000cc",
  PARTIAL: [
    "00000000-0000-0000-0000-000000000021",
    "00000000-0000-0000-0000-000000000022",
    "00000000-0000-0000-0000-000000000023",
  ],
  PARTIAL_TWO_MB: "00000000-0000-0000-0000-000000000024",
  ARTIST: "artist-1",
  ARTIST_B: "artist-2",
  ARTIST_PLAYER: "artist-player",
  ARTIST_PAGER: "artist-pager",
} as const;

export const PAGER_SONGS = 250;
export const PAGER_ALBUMS = 30;

const pad = (n: number, width = 3) => String(n).padStart(width, "0");

/** The catalog the fake MusicBrainz serves: a few hand-made records plus bulk rows for paging. */
export function buildCatalog(): FakeMbData {
  const recordings: NonNullable<FakeMbData["recordings"]> = [
    { id: IDS.OWNED, title: "Owned Track", artist: "Local Artist", artistMbid: "local-1", lengthSec: 2, score: 100 },
    { id: IDS.MISSING, title: "Missing Track", artist: "Test Artist", artistMbid: IDS.ARTIST, lengthSec: 2, score: 100, releaseMbid: IDS.RELEASE },
    { id: IDS.MISSING_B, title: "Missing B", artist: "Test Artist", artistMbid: IDS.ARTIST, lengthSec: 2, score: 100, releaseMbid: IDS.RELEASE },
    { id: IDS.MISSING_PL, title: "Grey Song", artist: "Test Artist", artistMbid: IDS.ARTIST, lengthSec: 2, score: 100 },
    { id: IDS.LONG, title: "Long Song", artist: "Player Artist", artistMbid: IDS.ARTIST_PLAYER, lengthSec: 30, score: 100 },
    ...IDS.PLAYABLE.map((id, i) => ({
      id,
      title: `Playable ${i + 1}`,
      artist: "Player Artist",
      artistMbid: IDS.ARTIST_PLAYER,
      lengthSec: 2,
      score: 100,
      releaseMbid: IDS.PLAYABLE_RELEASE,
    })),
  ];
  const releases: NonNullable<FakeMbData["releases"]> = {
    [IDS.RELEASE]: {
      id: IDS.RELEASE,
      title: "Test Album",
      artist: "Test Artist",
      artistMbid: IDS.ARTIST,
      releaseGroupMbid: IDS.RELEASE,
      year: "2019",
      tracks: [
        { recordingMbid: IDS.MISSING, title: "Missing Track", lengthSec: 2, position: 1 },
        { recordingMbid: IDS.MISSING_B, title: "Missing B", lengthSec: 2, position: 2 },
      ],
    },
    [IDS.PLAYABLE_RELEASE]: {
      id: IDS.PLAYABLE_RELEASE,
      title: "Playable Album",
      artist: "Player Artist",
      artistMbid: IDS.ARTIST_PLAYER,
      releaseGroupMbid: IDS.PLAYABLE_RELEASE,
      year: "2021",
      tracks: IDS.PLAYABLE.map((id, i) => ({
        recordingMbid: id,
        title: `Playable ${i + 1}`,
        lengthSec: 2,
        position: i + 1,
      })),
    },
    [IDS.PARTIAL_RELEASE]: {
      id: IDS.PARTIAL_RELEASE,
      title: "Partial Album",
      artist: "Partial Artist",
      artistMbid: "artist-partial",
      releaseGroupMbid: IDS.PARTIAL_RELEASE,
      year: "2020",
      tracks: [
        { recordingMbid: IDS.PARTIAL[0], title: "Partial One", lengthSec: 2, position: 1 },
        { recordingMbid: IDS.PARTIAL_TWO_MB, title: "Partial Two", lengthSec: 2, position: 2 },
        { recordingMbid: IDS.MISSING, title: "Missing Track", lengthSec: 2, position: 3 },
        { recordingMbid: IDS.MISSING_B, title: "Missing B", lengthSec: 2, position: 4 },
      ],
    },
  };

  for (let i = 1; i <= PAGER_SONGS; i++) {
    recordings.push({
      id: `pager-rec-${pad(i)}`,
      title: `Pager Song ${pad(i)}`,
      artist: "Pager Band",
      artistMbid: IDS.ARTIST_PAGER,
      lengthSec: 180 + (i % 50),
      score: 90,
    });
  }
  for (let i = 1; i <= PAGER_ALBUMS; i++) {
    const id = `pager-rel-${pad(i)}`;
    releases[id] = {
      id,
      title: `Pager Album ${pad(i)}`,
      artist: "Pager Band",
      artistMbid: IDS.ARTIST_PAGER,
      releaseGroupMbid: id,
      year: String(1990 + i),
      tracks: [{ recordingMbid: `pager-rec-${pad(i)}`, title: `Pager Song ${pad(i)}`, lengthSec: 200, position: 1 }],
    };
  }

  return {
    artists: [
      {
        id: IDS.ARTIST,
        name: "Test Artist",
        score: 100,
        bio: "Test Artist is a fictional band used for e2e coverage of bios and suggestions.",
        imageUrl: "/e2e/art/artist-1.svg",
        tags: ["rock", "energetic"],
        suggested: [{ id: IDS.ARTIST_B, name: "Suggested Act" }],
      },
      {
        id: IDS.ARTIST_B,
        name: "Suggested Act",
        score: 90,
        bio: "Suggested Act is the second fictional band.",
        imageUrl: "/e2e/art/artist-2.svg",
        suggested: [{ id: IDS.ARTIST, name: "Test Artist" }],
      },
      {
        id: IDS.ARTIST_PLAYER,
        name: "Player Artist",
        score: 80,
        imageUrl: "/e2e/art/artist-player.svg",
        tags: ["rock", "energetic"],
        suggested: [{ id: IDS.ARTIST, name: "Test Artist" }],
      },
      {
        id: IDS.ARTIST_PAGER,
        name: "Pager Band",
        score: 80,
        imageUrl: "/e2e/art/artist-pager.svg",
        tags: ["rock", "energetic"],
      },
      ...Array.from({ length: 30 }, (_, i) => ({
        id: `pager-art-${pad(i + 1)}`,
        name: `Pager Artist ${pad(i + 1)}`,
        score: 50,
      })),
    ],
    recordings,
    releases,
  };
}

/** Flat-colour cover whose hue depends on the id, so screenshots are stable and offline. */
export function coverSvg(seed: string): string {
  const hue = [...seed].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 11);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
<rect width="300" height="300" fill="hsl(${hue} 55% 38%)"/>
<circle cx="150" cy="150" r="92" fill="hsl(${(hue + 40) % 360} 60% 55%)"/>
<circle cx="150" cy="150" r="26" fill="hsl(${hue} 55% 22%)"/>
</svg>`;
}
