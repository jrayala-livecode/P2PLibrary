import { expect, test } from "@playwright/test";
import { pane, row, scrollPaneTo, scrollTop } from "./helpers";

const ROW_PX = 56;

test.beforeEach(async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title");
  await expect(page.getByTestId("track-list")).toHaveAttribute("data-total", /^5\d{3}$/);
});

test("5,000 songs render through a small window of rows", async ({ page }) => {
  const total = Number(await page.getByTestId("track-list").getAttribute("data-total"));
  expect(total).toBeGreaterThanOrEqual(5000);
  await expect(page.getByTestId("library-count")).toHaveText(/^5,\d{3} songs$/);
  await expect(row(page, 0)).toBeVisible();
  expect(await page.getByTestId("song-row").count()).toBeLessThan(80);

  // The list is as tall as every row from the start, so the scrollbar is honest.
  const height = await pane(page).evaluate((el) => el.scrollHeight);
  expect(height).toBeGreaterThanOrEqual(total * ROW_PX);

  await pane(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(row(page, total - 1)).toBeVisible();
  await expect(row(page, total - 1)).toContainText("Seed Song 4994");
  expect(await page.getByTestId("song-row").count()).toBeLessThan(80);
});

test("rows that arrive late do not move the list", async ({ page }) => {
  // Hold the page that contains row 2500 so the placeholders are on screen first.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/api\/library\/tracks\?.*offset=2500/, async (route) => {
    await held;
    await route.continue();
  });

  await scrollPaneTo(page, 2500 * ROW_PX);
  await expect(row(page, 2500)).toHaveCount(0);
  const before = {
    top: await scrollTop(page),
    height: await pane(page).evaluate((el) => el.scrollHeight),
  };

  release();
  await expect(row(page, 2500)).toBeVisible();
  expect(await scrollTop(page)).toBe(before.top);
  expect(await pane(page).evaluate((el) => el.scrollHeight)).toBe(before.height);

  // Row 2500 sits exactly one row height below row 2499.
  const a = await row(page, 2500).boundingBox();
  const b = await row(page, 2501).boundingBox();
  expect(Math.round(b!.y - a!.y)).toBe(ROW_PX);
});

test("a fast scroll loads where it stops, not everything on the way", async ({ page }) => {
  const offsets: number[] = [];
  // A real network takes time to answer; on localhost every page would land between frames.
  await page.route(/\/api\/library\/tracks\?/, async (route) => {
    offsets.push(Number(new URL(route.request().url()).searchParams.get("offset")));
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.continue();
  });
  await pane(page).evaluate(async (el, rowPx) => {
    for (let y = 0; y <= 4000; y += 100) {
      el.scrollTo(0, y * rowPx);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, ROW_PX);
  await expect(row(page, 4000)).toBeVisible();
  expect(offsets).toContain(4000);
  // 40 pages were crossed; only a handful may have been requested.
  expect(offsets.length).toBeLessThan(15);
});

test("arrow keys move through rows and Enter plays", async ({ page }) => {
  await row(page, 0).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(row(page, 2)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(row(page, 1)).toBeFocused();

  await page.keyboard.press("End");
  const total = Number(await page.getByTestId("track-list").getAttribute("data-total"));
  await expect(row(page, total - 1)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(row(page, 0)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByTestId("player-title")).toHaveText(
    (await row(page, 0).locator(".title").textContent())!,
  );
});
