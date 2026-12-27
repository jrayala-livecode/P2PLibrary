import { expect, test } from "@playwright/test";
import { row, scrollPaneTo, scrollTop, trackClickScroll } from "./helpers";

const ROW_PX = 56;
const TARGET_ROW = 1200;

test("Back returns to the same row, Forward works, the rail resets to the top", async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title");
  await expect(row(page, 0)).toBeVisible();

  await scrollPaneTo(page, TARGET_ROW * ROW_PX + 20);
  await expect(row(page, TARGET_ROW + 2)).toBeVisible();
  const clickTop = await trackClickScroll(page);
  const title = await row(page, TARGET_ROW + 2).locator(".title").textContent();

  await row(page, TARGET_ROW + 2).locator(".album a").click();
  await expect(page.getByTestId("album-page")).toBeVisible();
  expect(await scrollTop(page)).toBe(0);
  const saved = await clickTop();
  expect(saved).toBeGreaterThan(TARGET_ROW * ROW_PX - 1000);

  await page.getByTestId("nav-back").click();
  await expect(row(page, TARGET_ROW + 2)).toBeVisible();
  await expect(row(page, TARGET_ROW + 2).locator(".title")).toHaveText(title!);
  await expect.poll(() => scrollTop(page)).toBe(saved);

  await page.getByTestId("nav-forward").click();
  await expect(page.getByTestId("album-page")).toBeVisible();
  expect(await scrollTop(page)).toBe(0);

  // The browser's own Back button behaves the same as the in-app one.
  await page.goBack();
  await expect(row(page, TARGET_ROW + 2)).toBeVisible();
  await expect.poll(() => scrollTop(page)).toBe(saved);

  await page.getByTestId("nav-library").click();
  await expect.poll(() => scrollTop(page)).toBe(0);
  await expect(page).toHaveURL(/tab=songs/);
});

test("a grid restores its scroll position too", async ({ page }) => {
  await page.goto("/library?tab=albums&sort=title");
  await expect(page.getByTestId("album-card").first()).toBeVisible();
  await scrollPaneTo(page, 6000);
  await expect.poll(() => scrollTop(page)).toBe(6000);
  const clickTop = await trackClickScroll(page);
  const card = page.getByTestId("album-card").nth(8);
  const name = (await card.locator(".title").textContent())?.trim();
  // Lazy art reflows the virtual grid, so the card found by title can detach before the click lands.
  await expect(async () => {
    if (await page.getByTestId("album-page").count()) return;
    await page.getByTestId("album-card").filter({ hasText: name! }).first().click({ timeout: 3000 });
  }).toPass({ timeout: 20000 });
  await expect(page.getByTestId("album-page")).toContainText(name!);
  const saved = await clickTop();
  expect(saved).toBeGreaterThan(5000);
  await page.goBack();
  await expect(page.getByTestId("album-card").filter({ hasText: name! })).toBeVisible();
  await expect.poll(() => scrollTop(page)).toBe(saved);
});

test("a new navigation always starts at the top", async ({ page }) => {
  await page.goto("/library?tab=songs");
  await expect(row(page, 0)).toBeVisible();
  await scrollPaneTo(page, 3000);
  await page.getByTestId("nav-home").click();
  await expect(page.getByTestId("home-page")).toBeVisible();
  expect(await scrollTop(page)).toBe(0);
});
