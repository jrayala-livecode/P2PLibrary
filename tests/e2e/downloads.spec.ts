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

  const done = page
    .getByTestId("downloads-finished")
    .getByTestId("download-row")
    .filter({ hasText: "Missing Track" });
  await expect(done).toBeVisible({ timeout: 30_000 });
  await expect(done.getByTestId("download-note")).toContainText("Added to your library");
});

test("misses stay in progress with another search, Stop cancels, Try again works", async ({
  page,
  request,
}) => {
  const ids = await getIds(request);
  // Waiting for a later search (backoff in the future).
  await request.post("/e2e/job", {
    data: {
      id: "j-wait",
      recordingMbid: "still-looking",
      title: "Still Looking",
      status: "queued",
      error: "no_candidates",
      nextSearchAt: "2099-01-01 00:00:00",
      searchCount: 2,
    },
  });
  await request.post("/e2e/job", {
    data: {
      id: "j-fail",
      recordingMbid: ids.MISSING_B,
      title: "Missing B",
      status: "failed",
      error: "cancelled",
    },
  });
  await request.post("/e2e/job", {
    data: {
      id: "j-run",
      recordingMbid: "nobody-has-this",
      title: "Stuck Song",
      status: "downloading",
      progress: 0.5,
    },
  });
  await page.goto("/downloads");

  const active = page.getByTestId("downloads-active").getByTestId("download-row");
  await expect(active).toHaveCount(2);
  await expect(page.getByText("Still Looking")).toBeVisible();
  await expect(page.getByText("will try another search")).toBeVisible();
  await expect(page.getByText("Stuck Song")).toBeVisible();
  await expect(page.getByTestId("nav-downloads-count")).toHaveText("2");

  await page
    .getByTestId("downloads-active")
    .getByTestId("download-row")
    .filter({ hasText: "Still Looking" })
    .getByTestId("download-cancel")
    .click();
  await expect(page.getByTestId("downloads-active").getByText("Still Looking")).toHaveCount(0);
  const stopped = page
    .getByTestId("downloads-failed")
    .getByTestId("download-row")
    .filter({ hasText: "Still Looking" });
  await expect(stopped).toBeVisible();
  await expect(stopped.getByTestId("download-note")).toContainText("Stopped looking");

  const failed = page.getByTestId("downloads-failed").getByTestId("download-row");
  await expect(failed.filter({ hasText: "Missing B" })).toBeVisible();
  await failed.filter({ hasText: "Missing B" }).getByTestId("download-retry").click();
  await expect(
    page.getByTestId("downloads-finished").getByTestId("download-row").filter({ hasText: "Missing B" }),
  ).toBeVisible({ timeout: 30_000 });
});
