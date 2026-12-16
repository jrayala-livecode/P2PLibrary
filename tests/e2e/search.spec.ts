import { test, expect } from "@playwright/test";

test("explore search returns artists/tracks", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-search").click();
  await expect(page.getByTestId("search-page")).toBeVisible();
  await page.getByTestId("search-input").fill("Test");
  await page.getByTestId("search-input").press("Enter");
  await expect(page.getByTestId("artist-result").first()).toBeVisible();
  await expect(page.getByTestId("play-recording").first()).toBeVisible();
});
