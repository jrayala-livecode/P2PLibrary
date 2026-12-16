import { expect, test, type Page } from "@playwright/test";
import { getIds, playAlbum, resetServer, row, settled } from "./helpers";

const VIEW = { width: 390, height: 844 };

const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("navigation is a tab bar along the bottom edge", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-page")).toBeVisible();
  const tab = (await page.getByTestId("nav-library").boundingBox())!;
  expect(tab.y + tab.height).toBeGreaterThan(VIEW.height - 8);
  expect(tab.height).toBeGreaterThanOrEqual(44);

  await page.getByTestId("nav-library").tap();
  await expect(page.getByTestId("library-page")).toBeVisible();
  await page.getByTestId("nav-search").tap();
  await expect(page.getByTestId("search-page")).toBeVisible();
  await noSidewaysScroll(page);
});

test("pages fit the screen width", async ({ page, request }) => {
  const ids = await getIds(request);
  const pages: Array<[path: string, ready: string]> = [
    ["/library?tab=songs", "song-row"],
    ["/library?tab=albums", "album-card"],
    ["/library?tab=artists", "artist-card"],
    ["/explore?q=Pager", "search-songs"],
    [`/artist/${ids.ARTIST}`, "artist-name"],
    [`/album/${ids.PLAYABLE_RELEASE}`, "song-row"],
    [`/album/${ids.PARTIAL_RELEASE}`, "album-extras"],
    ["/downloads", "disk-space"],
    ["/settings", "settings-page"],
  ];
  for (const [path, ready] of pages) {
    await page.goto(path);
    await expect(page.getByTestId(ready).first()).toBeVisible();
    await noSidewaysScroll(page);
  }
});

test("song rows keep a touch-sized play target and a menu button", async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title");
  await expect(row(page, 0)).toBeVisible();
  const box = (await row(page, 0).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(48);
  expect(box.width).toBeLessThanOrEqual(VIEW.width);
  await expect(row(page, 0).getByTestId("track-menu")).toBeVisible();
});

test("the player is compact and the queue opens as a bottom sheet", async ({ page, request }) => {
  await playAlbum(page, await getIds(request));
  const bar = (await page.getByTestId("player-bar").boundingBox())!;
  expect(bar.width).toBe(VIEW.width);
  expect(bar.height).toBeLessThanOrEqual(72);
  await expect(page.getByTestId("player-toggle")).toBeVisible();
  await expect(page.getByTestId("player-next")).toBeVisible();
  await expect(page.getByTestId("player-shuffle")).toBeHidden();
  await expect(page.getByTestId("volume")).toBeHidden();

  await page.getByTestId("queue-toggle").tap();
  const sheet = page.getByTestId("queue-panel");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId("queue-item")).toHaveCount(3);
  await settled(page, "queue-panel");
  const box = (await sheet.boundingBox())!;
  expect(box.width).toBe(VIEW.width);
  expect(box.y).toBeGreaterThan(100);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + 1);

  await page.getByTestId("open-now-playing").tap();
  await expect(page.getByTestId("now-playing")).toBeVisible();
  await settled(page, "now-playing");
  await noSidewaysScroll(page);
});

test("rows show their queue and playlist buttons without hover", async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title");
  for (const id of ["row-add-queue", "row-add-playlist"]) {
    const button = row(page, 0).getByTestId(id);
    await expect(button).toBeVisible();
    const box = (await button.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
    expect(box.x + box.width).toBeLessThanOrEqual(VIEW.width);
  }
  await row(page, 0).getByTestId("row-add-queue").tap();
  await expect(page.getByText("Added to queue")).toBeVisible();
});

test("a long press selects, taps extend, and the bar fits above the player", async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title");
  const title = (i: number) => row(page, i).locator(".main .title");
  const box = (await title(1).boundingBox())!;
  const at = { x: box.x + 20, y: box.y + box.height / 2 };
  const touch = (type: string) =>
    title(1).dispatchEvent(type, {
      pointerType: "touch",
      isPrimary: true,
      bubbles: true,
      clientX: at.x,
      clientY: at.y,
    });
  await touch("pointerdown");
  await expect(page.getByTestId("selection-count")).toHaveText("1 song selected");
  await touch("pointerup");

  await title(2).tap();
  await expect(page.getByTestId("selection-count")).toHaveText("2 songs selected");
  await expect(row(page, 2).getByTestId("row-check")).toBeVisible();

  await settled(page, "selection-bar");
  const bar = (await page.getByTestId("selection-bar").boundingBox())!;
  expect(bar.x).toBeGreaterThanOrEqual(0);
  expect(bar.x + bar.width).toBeLessThanOrEqual(VIEW.width);
  const tabs = (await page.getByTestId("nav-library").boundingBox())!;
  expect(bar.y + bar.height).toBeLessThanOrEqual(tabs.y);
  await noSidewaysScroll(page);

  await page.getByTestId("selection-clear").tap();
  await expect(page.getByTestId("selection-bar")).toHaveCount(0);
});
