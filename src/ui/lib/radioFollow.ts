import { queue } from "./queue.svelte";
import { advanceRadio } from "./radio.svelte";

/** Drop one auto-playlist song and load whatever the server puts next. */
export async function continueRadio(
  recordingMbid: string,
  stillCurrent: () => boolean,
  load: () => void,
  fail: () => void,
  stop: () => void,
) {
  try {
    const items = await advanceRadio(recordingMbid);
    if (!stillCurrent()) return;
    if (items.length === 0) {
      stop();
      return;
    }
    queue.set(items, 0);
    load();
  } catch {
    if (stillCurrent()) fail();
  }
}
