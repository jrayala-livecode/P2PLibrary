import { expect, test } from "@playwright/test";
import { getIds, resetServer } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("mode colors the playlists tab and a missing song is skipped", async ({ page, request }) => {
  const ids = await getIds(request);
  await request.post("/api/history", { data: { recordingMbid: ids.PLAYABLE[0] } });

  await page.goto("/library?tab=playlists");
  await expect(page.getByTestId("radio-mode")).toBeVisible();
  await page.getByTestId("radio-mode").click();
  await expect(page.getByTestId("radio-mode-modal")).toBeVisible();
  await page.getByTestId("radio-mode-exploratory").click();
  await expect(page.getByTestId("tab-playlists")).toHaveCSS("background-color", "rgb(179, 136, 255)");

  await page.getByTestId("radio-mode").click();
  await page.getByTestId("radio-mode-basic").click();
  await expect(page.getByTestId("tab-playlists")).toHaveCSS("background-color", "rgb(45, 212, 191)");

  await page.getByTestId("radio-play").click();
  const missing = page.locator('[data-testid="radio-row"][data-availability="missing"], [data-testid="radio-row"][data-availability="queued"], [data-testid="radio-row"][data-availability="downloading"]');
  await expect(missing.first()).toBeVisible();
  const missingId = await missing.first().getAttribute("data-availability");
  expect(missingId).toBeTruthy();

  const before = await page.getByTestId("radio-row").count();
  // Jump to the download slot: each Next drops the song that was current.
  for (let i = 0; i < before; i++) {
    const rows = page.getByTestId("radio-row");
    if ((await rows.count()) === 0) break;
    const last = rows.last();
    const availability = await last.getAttribute("data-availability");
    if (availability !== "owned" && (await rows.count()) === 1) break;
    await page.getByTestId("player-next").click();
    await page.waitForTimeout(200);
  }
  await expect(
    page.locator('[data-testid="radio-row"][data-availability="missing"]'),
  ).toHaveCount(0);

  await page.getByTestId("new-playlist-name").fill("Manual");
  await page.getByTestId("create-playlist").click();
  await expect(page.getByTestId("playlist-name")).toHaveText("Manual");
});
