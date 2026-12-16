import { test, expect } from "@playwright/test";

test("album remainder is queued after first track", async ({ page, request }) => {
  const ids = await request.get("/e2e/ids").then((r) => r.json());
  await request.post("/api/play", {
    data: { recordingMbid: ids.MISSING, releaseMbid: ids.RELEASE },
  });
  // allow worker ticks
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(500);
    const queue = await request.get("/api/queue").then((r) => r.json());
    const hasB = queue.some(
      (j: { recording_mbid: string }) => j.recording_mbid === ids.MISSING_B,
    );
    const aReady = queue.some(
      (j: { recording_mbid: string; status: string }) =>
        j.recording_mbid === ids.MISSING && j.status === "ready",
    );
    if (aReady && hasB) {
      expect(hasB).toBeTruthy();
      return;
    }
  }
  const queue = await request.get("/api/queue").then((r) => r.json());
  expect(
    queue.some((j: { recording_mbid: string }) => j.recording_mbid === ids.MISSING_B),
  ).toBeTruthy();
});
