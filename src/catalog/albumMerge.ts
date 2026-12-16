/** Lowercase letters and digits only, accents removed: "Señor (Live)!" -> "senorlive". */
export function titleKey(title: string | null | undefined): string {
  return (title ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export type Merged<R, O> = {
  /** One entry per track of the release, in release order; `owned` is the file that has it. */
  tracks: Array<{ release: R; owned: O | null }>;
  /** Owned files filed under this album that match none of its tracks. */
  extras: O[];
};

/**
 * Lines a release's tracklist up with the files owned from it. A file matches a track by
 * recording id, or failing that by title: tags often carry another recording of the same song.
 */
export function mergeAlbum<R extends { recordingMbid: string; title: string }, O>(
  release: R[],
  owned: O[],
  ownedId: (o: O) => string | null,
  ownedTitle: (o: O) => string | null,
): Merged<R, O> {
  const free = new Set(owned);
  const take = (match: (o: O) => boolean): O | null => {
    for (const o of free) {
      if (match(o)) {
        free.delete(o);
        return o;
      }
    }
    return null;
  };

  const byId = release.map((r) => take((o) => ownedId(o) === r.recordingMbid));
  const tracks = release.map((r, i) => {
    const key = titleKey(r.title);
    const hit = byId[i] ?? (key ? take((o) => titleKey(ownedTitle(o)) === key) : null);
    return { release: r, owned: hit };
  });
  return { tracks, extras: owned.filter((o) => free.has(o)) };
}
