import { test, expect } from "@playwright/test";

test("create playlist, add missing track, row is greyed", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-library").click();
  await page.getByTestId("new-playlist-name").fill("E2E Mix");
  await page.getByTestId("create-playlist").click();
  await expect(page.getByTestId("playlist-page")).toBeVisible();

  await page.getByTestId("nav-search").click();
  await expect(page.getByTestId("search-page")).toBeVisible();
  // Dedicated MBID — download specs mutate "Missing Track" / "Missing B"
  await page.getByTestId("search-input").fill("Grey Song");
  await page.getByTestId("search-input").press("Enter");
  const missing = page.locator('[data-testid="song-row"][data-availability="missing"]').first();
  await expect(missing).toBeVisible({ timeout: 10_000 });
  await missing.getByTestId("add-to-playlist").click();
  await expect(page.getByTestId("playlist-sheet")).toBeVisible();
  await page.getByRole("button", { name: "E2E Mix" }).click();

  await page.getByTestId("nav-library").click();
  await page.getByTestId("playlist-card").filter({ hasText: "E2E Mix" }).click();
  await expect(page.getByTestId("playlist-page")).toBeVisible();
  await expect(
    page.locator('[data-testid="song-row"][data-availability="missing"]').first(),
  ).toBeVisible();
});
