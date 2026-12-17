import { expect, test, type Page } from "@playwright/test";
import { getIds, playLongSong, resetServer, settled } from "./helpers";

/** Parts that change with the clock, not with the design. */
const moving = (page: Page) => [
  page.getByTestId("seek-bar"),
  page.getByTestId("player-time"),
];

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".skeleton")).toHaveCount(0);
  await expect(page).toHaveScreenshot(`${name}.png`, { mask: moving(page) });
}

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("explore discovery", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByTestId("you-might-like")).toBeVisible();
  await shot(page, "explore");
});

test("home", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-page")).toBeVisible();
  await expect(page.getByTestId("album-card").first()).toBeVisible();
  await shot(page, "home");
});

test("search results", async ({ page }) => {
  await page.goto("/explore?q=Test");
  await expect(page.getByTestId("top-result")).toBeVisible();
  await expect(page.getByTestId("search-albums")).toBeVisible();
  await shot(page, "search");
});

test("library songs", async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title");
  await expect(page.getByTestId("song-row").first()).toBeVisible();
  await shot(page, "library-songs");
});

test("artist", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto(`/artist/${ids.ARTIST}`);
  await expect(page.getByTestId("artist-name")).toBeVisible();
  await expect(page.getByTestId("artist-suggested")).toBeVisible();
  await shot(page, "artist");
});

test("album", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto(`/album/${ids.PLAYABLE_RELEASE}`);
  await expect(page.getByTestId("song-row")).toHaveCount(3);
  await shot(page, "album");
});

test("downloads", async ({ page, request }) => {
  await request.post("/e2e/job", {
    data: { id: "v-run", recordingMbid: "v-1", title: "Halfway Song", status: "downloading", progress: 0.5 },
  });
  await request.post("/e2e/job", {
    data: { id: "v-fail", recordingMbid: "v-3", title: "Lost Song", status: "failed", error: "no_candidates" },
  });
  await page.goto("/downloads");
  await expect(page.getByTestId("downloads-failed")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Free space is the machine's, not the design's.
  await expect(page).toHaveScreenshot("downloads.png", { mask: [page.getByTestId("disk-space")] });
});

test("now playing", async ({ page }) => {
  await playLongSong(page);
  await page.getByTestId("player-toggle").click();
  await page.getByTestId("open-now-playing").click();
  await expect(page.getByTestId("now-playing")).toBeVisible();
  await settled(page, "now-playing");
  await shot(page, "now-playing");
});
