import { test, expect } from "@playwright/test";

test("library page lists indexed files", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-library").click();
  await expect(page.getByTestId("library-page")).toBeVisible();
  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await expect(page.getByText("Owned Track")).toBeVisible();
});
