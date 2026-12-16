import { expect, test, type Page } from "@playwright/test";
import { getIds, mbOutage, resetServer } from "./helpers";

const BUSY = "MusicBrainz is busy";
// The UI repeats a busy read once on its own before it shows the message.
const SLOW = { timeout: 10_000 };

const error = (page: Page) => page.getByTestId("load-error").first();
const retry = (page: Page) => page.getByTestId("load-retry").first();

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test.afterEach(async ({ request }) => {
  await mbOutage(request, false);
});

test("search says MusicBrainz is busy and recovers on Retry", async ({ page, request }) => {
  await mbOutage(request, true);
  await page.goto("/explore?q=Test");
  await expect(error(page)).toContainText(BUSY, SLOW);
  await expect(page.getByTestId("no-results")).toHaveCount(0);

  await mbOutage(request, false);
  await retry(page).click();
  await expect(page.getByTestId("top-result")).toContainText("Test Artist");
  await expect(page.getByTestId("search-songs").getByTestId("song-row").first()).toBeVisible();
  await expect(page.getByTestId("load-error")).toHaveCount(0);
});

test("the full result list offers Retry instead of endless placeholders", async ({ page, request }) => {
  await mbOutage(request, true);
  await page.goto("/search/songs?q=Pager");
  await expect(error(page)).toContainText(BUSY, SLOW);

  await mbOutage(request, false);
  await retry(page).click();
  await expect(page.getByTestId("track-list")).toHaveAttribute("data-total", "250");
});

test("artist and album pages recover on Retry", async ({ page, request }) => {
  const ids = await getIds(request);
  await mbOutage(request, true);

  await page.goto(`/artist/${ids.ARTIST}`);
  await expect(error(page)).toContainText(BUSY, SLOW);
  await mbOutage(request, false);
  await retry(page).click();
  await expect(page.getByTestId("artist-name")).toHaveText("Test Artist");

  await mbOutage(request, true);
  await page.goto(`/album/rg/${ids.RELEASE}`);
  await expect(error(page)).toContainText(BUSY, SLOW);
  await mbOutage(request, false);
  await retry(page).click();
  await expect(page.getByTestId("album-page")).toContainText("Missing Track");
});

test("an album MusicBrainz does not have is reported as not found, not as busy", async ({ page }) => {
  await page.goto("/album/00000000-0000-0000-0000-00000000dead");
  await expect(page.getByTestId("album-page")).toContainText("Album not found");
  await expect(page.getByTestId("load-error")).toHaveCount(0);
});

test("a download that cannot be looked up is not queued", async ({ page, request }) => {
  await page.goto("/explore?q=Grey%20Song");
  const row = page.locator('[data-testid="song-row"][data-availability="missing"]').first();
  await expect(row).toBeVisible();

  await mbOutage(request, true);
  await row.hover();
  await row.getByTestId("download-track").click();
  await expect(page.getByText(BUSY)).toBeVisible();
  await expect(row).toHaveAttribute("data-availability", "missing");
  expect(await request.get("/api/downloads").then((r) => r.json())).toEqual([]);
});
