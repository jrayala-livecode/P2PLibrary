import type { Db } from "../db/client.js";
import { findByMbid } from "../db/repos/tracks.js";

export function lookupReadyByMbid(db: Db, mbid: string) {
  return findByMbid(db, mbid);
}
