import { describe, expect, it } from "vitest";
import { mergeAlbum, titleKey } from "../../src/catalog/albumMerge.js";

type Owned = { id: string | null; title: string | null };
const rel = (recordingMbid: string, title: string) => ({ recordingMbid, title });
const merge = (release: ReturnType<typeof rel>[], owned: Owned[]) =>
  mergeAlbum(release, owned, (o) => o.id, (o) => o.title);

describe("titleKey", () => {
  it("ignores case, accents, spacing and punctuation", () => {
    expect(titleKey("Señor (Live)!")).toBe("senorlive");
    expect(titleKey("  Hey   Jude ")).toBe(titleKey("hey jude"));
    expect(titleKey(null)).toBe("");
  });
});

describe("mergeAlbum", () => {
  const release = [rel("a", "One"), rel("b", "Two"), rel("c", "Three")];

  it("keeps release order and marks tracks without a file as not owned", () => {
    const b = { id: "b", title: "Two" };
    const out = merge(release, [b]);
    expect(out.tracks.map((t) => t.release.recordingMbid)).toEqual(["a", "b", "c"]);
    expect(out.tracks.map((t) => t.owned)).toEqual([null, b, null]);
    expect(out.extras).toEqual([]);
  });

  it("falls back to the title when the file is another recording of the song", () => {
    const other = { id: "zzz", title: "THREE!" };
    const out = merge(release, [other]);
    expect(out.tracks[2].owned).toBe(other);
    expect(out.extras).toEqual([]);
  });

  it("prefers an id match over an earlier title match", () => {
    const byTitle = { id: "x", title: "Two" };
    const byId = { id: "b", title: "Renamed" };
    const out = merge(release, [byTitle, byId]);
    expect(out.tracks[1].owned).toBe(byId);
    expect(out.extras).toEqual([byTitle]);
  });

  it("uses each file once and lists the unmatched ones as extras", () => {
    const first = { id: null, title: "One" };
    const again = { id: null, title: "One" };
    const bonus = { id: "q", title: "Bonus" };
    const out = merge(release, [first, again, bonus]);
    expect(out.tracks[0].owned).toBe(first);
    expect(out.extras).toEqual([again, bonus]);
  });

  it("never matches on an empty title", () => {
    const out = merge([rel("a", "???")], [{ id: null, title: null }]);
    expect(out.tracks[0].owned).toBeNull();
    expect(out.extras).toHaveLength(1);
  });
});
