import { expect, test, type Page } from "@playwright/test";
import { getIds, mbOutage, playerStatus, resetServer, row } from "./helpers";

const list = (page: Page) => page.getByTestId("album-tracks");
const availability = (page: Page) =>
  list(page)
    .getByTestId("song-row")
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-availability")));

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test.afterEach(async ({ request }) => {
  await mbOutage(request, false);
});

test("a library album lists the whole release with missing songs greyed", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto("/library?tab=albums&q=Partial");
  await page.getByTestId("album-card").first().click();
  await expect(page).toHaveURL(new RegExp(`/album/${ids.PARTIAL_RELEASE}$`));

  await expect(list(page).getByTestId("song-row")).toHaveCount(4);
  await expect(page.getByTestId("album-incomplete")).toHaveCount(0);
  expect(await availability(page)).toEqual(["owned", "owned", "missing", "missing"]);
  await expect(page.getByTestId("album-owned")).toContainText("2 of 4 in library");
  await expect(row(page, 1)).toContainText("Partial Two");
  await expect(row(page, 2)).toContainText("Missing Track");
  const songs = list(page).getByTestId("song-row");
  await expect(songs.nth(0)).not.toHaveClass(/dimmed/);
  await expect(songs.nth(2)).toHaveClass(/dimmed/);

  await expect(page.getByTestId("album-extras")).toContainText("Bonus Take");
  await expect(page.getByRole("link", { name: "Full album" })).toHaveCount(0);
});

test("Play starts the owned songs only", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto(`/album/${ids.PARTIAL_RELEASE}`);
  await expect(list(page).getByTestId("song-row")).toHaveCount(4);
  await page.getByTestId("album-play").click();
  await playerStatus(page, "ready");
  await page.getByTestId("queue-toggle").click();
  await expect(page.getByTestId("queue-item")).toHaveCount(2);
});

test("clicking a greyed song downloads it and the row turns owned", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto(`/album/${ids.PARTIAL_RELEASE}`);
  const missing = row(page, 2);
  await expect(missing).toHaveAttribute("data-availability", "missing");
  await missing.getByTestId("download-track").click();
  await expect(missing).toHaveAttribute("data-availability", "owned", { timeout: 30_000 });
  await expect(page.getByTestId("album-owned")).toContainText("3 of 4 in library");
  expect((await request.get(`/api/media/${ids.MISSING}`)).ok()).toBeTruthy();
  await expect(list(page).getByTestId("song-row")).toHaveCount(4);
});

test("clicking a greyed row plays it once it has arrived", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto(`/album/${ids.PARTIAL_RELEASE}`);
  await row(page, 2).locator(".main").click();
  await playerStatus(page, "ready", 30_000);
  await expect(page.getByTestId("player-title")).toHaveText("Missing Track");
  await expect(row(page, 2)).toHaveAttribute("data-availability", "owned");
});

test("during an outage the owned songs show, and Retry brings the full list", async ({ page, request }) => {
  const ids = await getIds(request);
  await mbOutage(request, true);
  await page.goto(`/album/${ids.PARTIAL_RELEASE}`);
  const notice = page.getByTestId("album-incomplete");
  await expect(notice).toHaveAttribute("data-reason", "busy");
  await expect(notice).toContainText("Full tracklist unavailable");
  await expect(list(page).getByTestId("song-row")).toHaveCount(3);
  expect(new Set(await availability(page))).toEqual(new Set(["owned"]));

  await mbOutage(request, false);
  await notice.getByTestId("load-retry").click();
  await expect(list(page).getByTestId("song-row")).toHaveCount(4);
  await expect(notice).toHaveCount(0);
  expect(await availability(page)).toEqual(["owned", "owned", "missing", "missing"]);
});
