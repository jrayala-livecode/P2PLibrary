import { expect, type APIRequestContext, type Page } from "@playwright/test";

export type Ids = {
  RELEASE: string;
  OWNED: string;
  MISSING: string;
  MISSING_B: string;
  MISSING_PL: string;
  LONG: string;
  PLAYABLE_RELEASE: string;
  PLAYABLE: string[];
  PARTIAL_RELEASE: string;
  PARTIAL: string[];
  PARTIAL_TWO_MB: string;
  ARTIST: string;
  ARTIST_B: string;
  ARTIST_PLAYER: string;
  ARTIST_PAGER: string;
};

export const getIds = (request: APIRequestContext): Promise<Ids> =>
  request.get("/e2e/ids").then((r) => r.json());

/** Back to the seeded library: no playlists, no history, no downloads. */
export const resetServer = (request: APIRequestContext) => request.post("/e2e/reset");

/** Starts (`true`) or ends (`false`) a MusicBrainz outage on the test server. */
export const mbOutage = (request: APIRequestContext, on: boolean) =>
  request.post("/e2e/mb-fail", { data: { calls: on ? 1000 : 0 } });

export const pane = (page: Page) => page.getByTestId("scroll-pane");
export const scrollTop = (page: Page) => pane(page).evaluate((el) => el.scrollTop);
export const scrollPaneTo = (page: Page, top: number) =>
  pane(page).evaluate((el, y) => el.scrollTo(0, y), top);

/**
 * Scroll offset at the moment of the last click. Playwright may scroll a target into view
 * before it clicks, so the offset read before the click is not always the one that was left.
 */
export async function trackClickScroll(page: Page) {
  await pane(page).evaluate((el) => {
    const w = window as unknown as { __clickTop: number };
    document.addEventListener("click", () => (w.__clickTop = el.scrollTop), true);
  });
  return () => page.evaluate(() => (window as unknown as { __clickTop: number }).__clickTop);
}

export const row = (page: Page, index: number) =>
  page.locator(`[data-testid="song-row"][data-row="${index}"]`);

export const playerStatus = (page: Page, status: string | RegExp, timeout = 15_000) =>
  expect(page.getByTestId("player-bar")).toHaveAttribute("data-status", status, { timeout });

/** Plays the three-track album made of real two-second files. */
export async function playAlbum(page: Page, ids: Ids) {
  await page.goto(`/album/${ids.PLAYABLE_RELEASE}`);
  await page.getByTestId("album-play").click();
  await playerStatus(page, "ready");
}

/** Plays the 30-second file, which leaves time to seek and pause. */
export async function playLongSong(page: Page) {
  await page.goto("/library?tab=songs&q=Long%20Song");
  await row(page, 0).getByTestId("play-recording").click();
  await playerStatus(page, "ready");
  await expect(page.getByTestId("player-title")).toHaveText("Long Song");
}

/** Waits for entrance animations inside `testid` to finish, so measurements see the final frame. */
export const settled = (page: Page, testid: string) =>
  page
    .getByTestId(testid)
    .evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => {}));
