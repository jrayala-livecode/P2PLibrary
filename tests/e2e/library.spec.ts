import { expect, test } from "@playwright/test";
import { row } from "./helpers";

test("chips switch between playlists, songs, albums and artists", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-library").click();
  await expect(page.getByTestId("library-page")).toBeVisible();
  await expect(page.getByTestId("new-playlist-name")).toBeVisible();

  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await expect(page.getByText("Owned Track")).toBeVisible();
  await expect(page.getByTestId("library-count")).toHaveText(/^5,\d{3} songs$/);

  await page.getByRole("button", { name: "Albums", exact: true }).click();
  await expect(page.getByTestId("library-count")).toHaveText(/^40\d albums$/);
  await expect(page.getByTestId("album-card").first()).toBeVisible();

  await page.getByRole("button", { name: "Artists", exact: true }).click();
  await expect(page.getByTestId("library-count")).toHaveText(/^15\d artists$/);
  await expect(page.getByTestId("artist-card").first()).toContainText("Atlas 000");
});

test("songs sort by title and filter by text", async ({ page }) => {
  await page.goto("/library?tab=songs");
  await expect(row(page, 0)).toBeVisible();

  await page.getByTestId("library-sort").selectOption("title");
  await expect(page).toHaveURL(/sort=title/);
  await expect(row(page, 0)).toContainText("Bonus Take");

  await page.getByTestId("library-filter").fill("Seed Song 0042");
  await expect(page.getByTestId("library-count")).toHaveText("1 song");
  await expect(row(page, 0)).toContainText("Seed Song 0042");
  await expect(page).toHaveURL(/q=Seed\+Song\+0042/);

  await page.getByTestId("library-filter").fill("no such song anywhere");
  await expect(page.getByTestId("track-list")).toContainText("Nothing matches");
});

test("an album card opens the album with its tracks", async ({ page }) => {
  await page.goto("/library?tab=albums");
  await page.getByTestId("library-filter").fill("Playable");
  await expect(page.getByTestId("library-count")).toHaveText("1 album");
  await page.getByTestId("album-card").click();

  await expect(page).toHaveURL(/\/library\/album\//);
  const album = page.getByTestId("album-page");
  await expect(album.getByRole("heading", { level: 1 })).toHaveText("Playable Album");
  await expect(album.getByTestId("song-row")).toHaveCount(3);
  await expect(album).toContainText("3 songs");
});

test("the jump bar scrolls the artist grid to a letter", async ({ page }) => {
  await page.goto("/library?tab=artists");
  await expect(page.getByTestId("artist-card").first()).toBeVisible();
  await expect(page.getByText("Zephyr 025")).toHaveCount(0);
  await page.getByTestId("jump-Z").click();
  await expect(page.getByText("Zephyr 025")).toBeVisible();
});
