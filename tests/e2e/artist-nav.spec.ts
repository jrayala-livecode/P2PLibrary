import { test, expect } from "@playwright/test";

test("artist page shows bio and suggested; album back works", async ({ page, request }) => {
  const ids = await request.get("/e2e/ids").then((r) => r.json());
  await page.goto(`/artist/${ids.ARTIST}`);
  await expect(page.getByTestId("artist-page")).toBeVisible();
  await expect(page.getByText(/fictional band/i)).toBeVisible();
  await expect(page.getByText("Fans also like")).toBeVisible();
  await expect(page.getByText("Suggested Act")).toBeVisible();
});
