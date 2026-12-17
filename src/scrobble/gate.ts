/** Last.fm: scrobble after half the track or four minutes, whichever comes first. */
export const SCROBBLE_MIN_SEC = 240;

export function shouldScrobble(positionSec: number, durationSec: number | null | undefined): boolean {
  if (!(positionSec > 0)) return false;
  if (positionSec >= SCROBBLE_MIN_SEC) return true;
  if (durationSec == null || !(durationSec > 0)) return false;
  return positionSec >= durationSec * 0.5;
}
