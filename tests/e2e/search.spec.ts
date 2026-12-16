import { test, expect } from "@playwright/test";

test("search page shows and returns artists/tracks", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("search-page")).toBeVisible();
  await page.getByTestId("search-input").fill("Test");
  await page.getByTestId("search-input").press("Enter");
  await expect(page.getByTestId("artist-result").first()).toBeVisible();
  await expect(page.getByTestId("play-recording").first()).toBeVisible();
});
