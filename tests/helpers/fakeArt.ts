import type { ArtFile, ArtworkService } from "../../src/discovery/artwork.js";

/** Minimal valid JPEG (1×1). */
const PIXEL = Buffer.from(
  "ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707" +
    "070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c" +
    "1c2837292c30313434341f27393d38323c2e333432ffdb0043010909090c0b0c180d" +
    "0d1832211c2132323232323232323232323232323232323232323232323232323232" +
    "32323232323232323232323232323232323232323232323232ffc000110800010001" +
    "03011100021100031101ffc40014000100000000000000000000000000000000ffc4" +
    "00140110000000000000000000000000000000ffda000c0301000210031000003f00" +
    "7f3f00ffd9",
  "hex",
);

const file = (rel: string): ArtFile => ({
  body: PIXEL,
  contentType: "image/jpeg",
  rel,
});

/** Test double that returns a tiny JPEG (except release-group / unknown artist). */
export const fakeArt = {
  coverForRelease: async (mbid: string) => `/api/art/release/${mbid}`,
  coverForReleaseGroup: async () => null,
  getRelease: async (mbid: string) => file(`release/${mbid}.jpg`),
  getReleaseGroup: async () => null,
  getArtist: async (mbid: string) =>
    mbid === "unknown" ? null : file(`artist/${mbid}.jpg`),
} as unknown as ArtworkService;
