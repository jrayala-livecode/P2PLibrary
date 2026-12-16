import { expect, test } from "@playwright/test";
import { resetServer, row } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("create playlist, add missing track, row is greyed", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-library").click();
  await page.getByTestId("new-playlist-name").fill("E2E Mix");
  await page.getByTestId("create-playlist").click();
  await expect(page.getByTestId("playlist-page")).toBeVisible();
  await expect(page.getByTestId("playlist-name")).toHaveText("E2E Mix");

  // Dedicated MBID: the download specs turn "Missing Track" and "Missing B" into owned files.
  await page.getByTestId("search-input").fill("Grey Song");
  await page.getByTestId("search-input").press("Enter");
  const missing = page.locator('[data-testid="song-row"][data-availability="missing"]').first();
  await expect(missing).toBeVisible();
  await missing.hover();
  await missing.getByTestId("track-menu").click();
  await page.getByTestId("menu-add-playlist").click();
  await expect(page.getByTestId("playlist-sheet")).toBeVisible();
  await page.getByTestId("playlist-sheet").getByRole("button", { name: /E2E Mix/ }).click();
  await expect(page.getByText("Added to E2E Mix")).toBeVisible();

  await page.getByTestId("nav-library").click();
  await page.getByTestId("playlist-card").filter({ hasText: "E2E Mix" }).click();
  await expect(page.getByTestId("playlist-page")).toBeVisible();
  await expect(page.getByTestId("playlist-count")).toHaveText("1 song");
  await expect(
    page.locator('[data-testid="song-row"][data-availability="missing"]').first(),
  ).toContainText("Grey Song");
});

test("rename, reorder and remove inside a playlist", async ({ page, request }) => {
  const playlist = await request.post("/api/playlists", { data: { name: "Order" } }).then((r) => r.json());
  const songs = await request.get("/api/library/tracks?sort=title&q=Playable").then((r) => r.json());
  for (const t of songs.items) {
    await request.post(`/api/playlists/${playlist.id}/tracks`, { data: t });
  }

  await page.goto(`/playlist/${playlist.id}`);
  await expect(page.getByTestId("playlist-count")).toHaveText("3 songs");
  await expect(row(page, 0)).toContainText("Playable 1");

  await page.getByTestId("rename-playlist").click();
  await page.getByTestId("playlist-name-input").fill("Reordered");
  await page.getByTestId("playlist-name-input").press("Enter");
  await expect(page.getByTestId("playlist-name")).toHaveText("Reordered");

  await row(page, 2).dragTo(row(page, 0));
  await expect(row(page, 0)).toContainText("Playable 3");
  await expect(row(page, 1)).toContainText("Playable 1");

  await row(page, 1).hover();
  await row(page, 1).getByTestId("track-menu").click();
  await page.getByTestId("menu-remove").click();
  await expect(page.getByTestId("playlist-count")).toHaveText("2 songs");
  await expect(row(page, 1)).toContainText("Playable 2");

  await page.reload();
  await expect(page.getByTestId("playlist-name")).toHaveText("Reordered");
  await expect(row(page, 0)).toContainText("Playable 3");
  await expect(row(page, 1)).toContainText("Playable 2");
});
