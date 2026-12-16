import { expect, test, type Page } from "@playwright/test";
import { getIds, playAlbum, playLongSong, playerStatus, resetServer, row } from "./helpers";

const title = (page: Page) => page.getByTestId("player-title");
const audioTime = (page: Page) =>
  page.getByTestId("audio").evaluate((el) => (el as HTMLAudioElement).currentTime);
const paused = (page: Page) =>
  page.getByTestId("audio").evaluate((el) => (el as HTMLAudioElement).paused);
const queueTitles = (page: Page) => page.getByTestId("queue-item").locator(".title").allTextContents();

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("an album plays through on its own, and Next and Previous move in it", async ({ page, request }) => {
  await playAlbum(page, await getIds(request));
  await expect(title(page)).toHaveText("Playable 1");
  // Each file is two seconds long; the next one starts without a click.
  await expect(title(page)).toHaveText("Playable 2", { timeout: 10_000 });

  await page.getByTestId("player-next").click();
  await expect(title(page)).toHaveText("Playable 3");
  await expect(page.getByTestId("player-next")).toBeDisabled();
  await page.getByTestId("player-prev").click();
  await expect(title(page)).toHaveText(/Playable [23]/);
});

test("seek bar, arrow keys and Space control the playing song", async ({ page }) => {
  await playLongSong(page);
  const seek = page.getByTestId("seek-bar");
  await expect(seek).toHaveAttribute("aria-valuemax", "30");

  const box = (await seek.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2);
  await expect.poll(() => audioTime(page)).toBeGreaterThan(14);
  expect(await audioTime(page)).toBeLessThan(19);

  await page.getByTestId("player-toggle").click();
  await expect.poll(() => paused(page)).toBe(true);
  const before = await audioTime(page);
  await page.locator("body").click({ position: { x: 700, y: 400 } });
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => audioTime(page)).toBeCloseTo(before + 5, 0);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => audioTime(page)).toBeCloseTo(before, 0);

  await page.keyboard.press("Space");
  await expect.poll(() => paused(page)).toBe(false);
  await page.keyboard.press("Space");
  await expect.poll(() => paused(page)).toBe(true);
});

test("the queue lists what is coming, takes Play next, reorders and removes", async ({ page, request }) => {
  await playAlbum(page, await getIds(request));
  await page.getByTestId("player-toggle").click();
  await page.getByTestId("queue-toggle").click();
  const items = page.getByTestId("queue-item");
  await expect(items).toHaveCount(3);
  await expect(items.first()).toHaveAttribute("data-current", "true");

  // Play next puts a song right after the current one.
  await page.goto("/library?tab=songs&q=Long%20Song");
  await page.getByTestId("queue-toggle").click();
  await expect(items).toHaveCount(3);
  await row(page, 0).hover();
  await row(page, 0).getByTestId("track-menu").click();
  await page.getByTestId("menu-play-next").click();
  expect(await queueTitles(page)).toEqual(["Playable 1", "Long Song", "Playable 2", "Playable 3"]);

  // Alt+Down is the keyboard form of dragging a queue row.
  await items.nth(1).locator(".jump").focus();
  await page.keyboard.press("Alt+ArrowDown");
  expect(await queueTitles(page)).toEqual(["Playable 1", "Playable 2", "Long Song", "Playable 3"]);

  await items.nth(3).dragTo(items.nth(1));
  expect(await queueTitles(page)).toEqual(["Playable 1", "Playable 3", "Playable 2", "Long Song"]);

  await items.nth(1).getByTestId("queue-remove").click();
  expect(await queueTitles(page)).toEqual(["Playable 1", "Playable 2", "Long Song"]);

  await page.getByTestId("queue-clear").click();
  await expect(items).toHaveCount(1);
});

test("the queue and the current song survive a reload", async ({ page, request }) => {
  await playAlbum(page, await getIds(request));
  await page.getByTestId("player-next").click();
  await expect(title(page)).toHaveText("Playable 2");
  await page.getByTestId("player-toggle").click();

  await page.reload();
  await expect(title(page)).toHaveText("Playable 2");
  await page.getByTestId("queue-toggle").click();
  await expect(page.getByTestId("queue-item")).toHaveCount(3);
  await expect(page.getByTestId("queue-item").nth(1)).toHaveAttribute("data-current", "true");
});

test("repeat cycles, shuffle keeps the current song first, and both can be undone", async ({ page, request }) => {
  await playAlbum(page, await getIds(request));
  await page.getByTestId("player-toggle").click();
  const repeat = page.getByTestId("player-repeat");
  await expect(repeat).toHaveAttribute("data-repeat", "off");
  await repeat.click();
  await expect(repeat).toHaveAttribute("data-repeat", "all");
  await repeat.click();
  await expect(repeat).toHaveAttribute("data-repeat", "one");
  await repeat.click();
  await expect(repeat).toHaveAttribute("data-repeat", "off");

  await page.getByTestId("queue-toggle").click();
  const shuffle = page.getByTestId("player-shuffle");
  await shuffle.click();
  await expect(shuffle).toHaveAttribute("aria-pressed", "true");
  const shuffled = await queueTitles(page);
  expect(shuffled[0]).toBe("Playable 1");
  expect([...shuffled].sort()).toEqual(["Playable 1", "Playable 2", "Playable 3"]);
  await shuffle.click();
  expect(await queueTitles(page)).toEqual(["Playable 1", "Playable 2", "Playable 3"]);
});

test("the now playing view opens from the bar and closes with Escape", async ({ page }) => {
  await playLongSong(page);
  await page.getByTestId("open-now-playing").click();
  await expect(page.getByTestId("now-playing")).toContainText("Long Song");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("now-playing")).toHaveCount(0);
  await playerStatus(page, "ready");
});
