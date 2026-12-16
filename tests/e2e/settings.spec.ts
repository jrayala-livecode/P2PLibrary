import { test, expect } from "@playwright/test";

test("settings page loads and saves", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-settings").click();
  await expect(page.getByTestId("settings-page")).toBeVisible();
  await page.getByTestId("min-bitrate").fill("256");
  await page.getByTestId("save-settings").click();
  await expect(page.getByText("Saved")).toBeVisible();
});
