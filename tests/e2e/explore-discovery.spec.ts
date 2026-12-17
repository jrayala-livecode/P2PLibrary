import { expect, test } from "@playwright/test";
import { getIds, playLongSong, resetServer } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("Explore empty shows You might like from the library", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByTestId("you-might-like")).toBeVisible();
  await expect(page.getByTestId("you-might-like")).toContainText("Kindred Band");
  await expect(page.getByTestId("something-different")).toContainText("Obscure Act");
});

test("artist and album pages show related shelves", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto(`/artist/${ids.ARTIST}`);
  await expect(page.getByTestId("artist-suggested")).toBeVisible();
  await expect(page.getByTestId("related-artists")).toContainText("Kindred Band");

  await page.goto(`/album/${ids.PLAYABLE_RELEASE}`);
  await expect(page.getByTestId("related-albums")).toContainText("Cousin Album");
});

test("song page and now playing offer more like this", async ({ page }) => {
  await playLongSong(page);
  await page.getByTestId("player-title").click();
  await expect(page).toHaveURL(/\/song\//);
  await expect(page.getByTestId("song-page")).toBeVisible();
  await expect(page.getByTestId("related-songs")).toContainText("Sibling Song");

  await page.getByTestId("open-now-playing").click();
  await expect(page.getByTestId("now-playing-related")).toBeVisible();
  await expect(page.getByTestId("now-playing-related")).toContainText("More like this");
});
