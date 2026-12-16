import { test, expect } from "@playwright/test";

test("missing track downloads then becomes ready", async ({ page, request }) => {
  const ids = await request.get("/e2e/ids").then((r) => r.json());
  await page.goto("/");
  await page.getByTestId("nav-search").click();
  await page.getByTestId("search-input").fill("Missing Track");
  await page.getByTestId("search-input").press("Enter");
  await page.getByTestId("play-recording").first().click();
  await expect(page.getByTestId("player-bar")).toHaveAttribute(
    "data-status",
    /queued|searching|downloading|validating|ready/,
  );
  await expect(page.getByTestId("player-bar")).toHaveAttribute("data-status", "ready", {
    timeout: 30_000,
  });
  const media = await request.get(`/api/media/${ids.MISSING}`);
  expect(media.ok()).toBeTruthy();
});
