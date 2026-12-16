/** Rips of one recording differ by a second or two of lead-in or trailing silence. */
export const DURATION_SLACK_SEC = 3;

/** Whether a file is the length MusicBrainz gives for the recording, within the slack. */
export function durationsMatch(fileSec: number | null, mbSec: number | null): boolean {
  if (fileSec == null || mbSec == null) return false;
  return Math.abs(Math.round(fileSec) - Math.round(mbSec)) <= DURATION_SLACK_SEC;
}
