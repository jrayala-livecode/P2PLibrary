import { test, expect } from "@playwright/test";

test("owned track plays from library without download", async ({ page, request }) => {
  const ids = await request.get("/e2e/ids").then((r) => r.json());
  await page.goto("/");
  await page.getByTestId("nav-search").click();
  await page.getByTestId("search-input").fill("Owned");
  await page.getByTestId("search-input").press("Enter");
  await page.getByTestId("play-recording").first().click();
  await expect(page.getByTestId("player-bar")).toHaveAttribute("data-status", "ready");
  const audio = page.getByTestId("audio");
  await expect(audio).toHaveAttribute("src", `/api/media/${ids.OWNED}`);
});
