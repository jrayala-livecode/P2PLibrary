import { test, expect } from "@playwright/test";

test("review page shows", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-review").click();
  await expect(page.getByTestId("review-page")).toBeVisible();
});
