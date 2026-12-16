import { expect, test } from "@playwright/test";
import { pane, row } from "./helpers";

test("typing searches after a pause, without pressing Enter", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/search/songs")) calls.push(req.url());
  });

  await page.goto("/");
  await page.getByTestId("search-input").pressSequentially("Test", { delay: 40 });
  await expect(page.getByTestId("search-page")).toBeVisible();
  await expect(page.getByTestId("artist-result").first()).toBeVisible();
  await expect(page.getByTestId("top-result")).toContainText("Test Artist");
  await expect(page.getByTestId("play-recording").first()).toBeAttached();
  await expect(page).toHaveURL(/\/explore\?q=Test$/);

  // Four keystrokes inside the debounce window make one search, not four.
  expect(calls).toHaveLength(1);
  expect(calls[0]).toContain("q=Test");
});

test("results have an albums shelf that opens the album", async ({ page }) => {
  await page.goto("/explore?q=Test");
  const albums = page.getByTestId("search-albums");
  await expect(albums).toContainText("Test Album");
  await albums.getByTestId("album-card").first().click();
  await expect(page.getByTestId("album-page")).toContainText("Missing Track");
  await expect(page).toHaveURL(/\/album\/rg\//);
});

test("Show all pages through every song as the list scrolls", async ({ page }) => {
  await page.goto("/explore?q=Pager");
  await expect(page.getByTestId("search-songs").getByTestId("song-row")).toHaveCount(4);
  await page.getByTestId("show-all-songs").click();

  await expect(page.getByTestId("search-all-page")).toBeVisible();
  await expect(page.getByTestId("track-list")).toHaveAttribute("data-total", "250");
  await expect(row(page, 0)).toContainText("Pager Song 001");
  await expect(row(page, 60)).toHaveCount(0);

  const second = page.waitForRequest(/\/api\/search\/songs\?.*offset=(?!0&)\d+/);
  await pane(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await second;
  await expect(row(page, 249)).toContainText("Pager Song 250");
});

test("searches are remembered and nothing-found is stated", async ({ page }) => {
  await page.goto("/explore?q=Pager");
  await expect(page.getByTestId("search-songs").getByTestId("song-row").first()).toBeVisible();
  await page.getByTestId("nav-search").click();
  await expect(page.getByTestId("recent-searches")).toContainText("Pager");

  await page.goto("/explore?q=zzzznothing");
  await expect(page.getByTestId("no-results")).toContainText("zzzznothing");
});
