import { expect, test } from "@playwright/test";
import { getIds, resetServer } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("the side menu opens a monitor with disk space and the Soulseek state", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-downloads").click();
  await expect(page).toHaveURL(/\/downloads$/);
  await expect(page.getByTestId("downloads-page")).toBeVisible();
  await expect(page.getByTestId("downloads-now")).toContainText("Nothing downloading");
  await expect(page.getByTestId("downloads-idle")).toBeVisible();
  await expect(page.getByTestId("disk-free")).toHaveText(/^[\d.]+ (MB|GB|TB)$/);
  await expect(page.getByTestId("soulseek-status")).toContainText("Connected");
  await expect(page.getByTestId("nav-downloads-count")).toHaveCount(0);
});

test("a download shows while it runs and moves to Finished", async ({ page, request }) => {
  const ids = await getIds(request);
  await page.goto("/downloads");
  await expect(page.getByTestId("downloads-idle")).toBeVisible();
  await request.post("/api/download", { data: { recordingMbid: ids.MISSING, releaseMbid: ids.RELEASE } });

  // The rest of the album follows on its own, so the song is picked out by name.
  const done = page
    .getByTestId("downloads-finished")
    .getByTestId("download-row")
    .filter({ hasText: "Missing Track" });
  await expect(done).toBeVisible({ timeout: 30_000 });
  await expect(done.getByTestId("download-note")).toContainText("Added to your library");
});

test("waiting and failed downloads are explained, and Try again restarts one", async ({ page, request }) => {
  const ids = await getIds(request);
  await request.post("/e2e/job", {
    data: { id: "j-fail", recordingMbid: ids.MISSING_B, title: "Missing B", status: "failed", error: "no_candidates" },
  });
  await request.post("/e2e/job", {
    data: { id: "j-run", recordingMbid: "nobody-has-this", title: "Stuck Song", status: "downloading", progress: 0.5 },
  });
  await page.goto("/downloads");

  const active = page.getByTestId("downloads-active").getByTestId("download-row");
  await expect(active).toHaveCount(1);
  await expect(active.first()).toContainText("Stuck Song");
  await expect(active.first().getByTestId("download-note")).toHaveText("Downloading · 50%");
  await expect(active.first().getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  await expect(page.getByTestId("downloads-now")).toContainText("1 song downloading");
  await expect(page.getByTestId("nav-downloads-count")).toHaveText("1");

  const failed = page.getByTestId("downloads-failed").getByTestId("download-row");
  await expect(failed).toHaveCount(1);
  await expect(failed.first()).toContainText("Nobody on Soulseek is sharing this song");
  await expect(failed.first()).not.toContainText("no_candidates");

  await failed.getByTestId("download-retry").click();
  await expect(page.getByTestId("downloads-failed")).toHaveCount(0);
  await expect(
    page.getByTestId("downloads-finished").getByTestId("download-row").filter({ hasText: "Missing B" }),
  ).toBeVisible({ timeout: 30_000 });
});
