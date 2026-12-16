import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { getIds, playLongSong, resetServer, settled } from "./helpers";

/** Rule ids of the violations axe rates serious or critical. */
async function blockers(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
}

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("no serious accessibility violations on any page", async ({ page, request }) => {
  const ids = await getIds(request);
  const pages: Array<[path: string, ready: string]> = [
    ["/", "home-page"],
    ["/explore", "search-page"],
    ["/explore?q=Test", "top-result"],
    ["/search/songs?q=Pager", "song-row"],
    ["/library?tab=playlists", "library-page"],
    ["/library?tab=songs", "song-row"],
    ["/library?tab=albums", "album-card"],
    ["/library?tab=artists", "artist-card"],
    [`/artist/${ids.ARTIST}`, "artist-name"],
    [`/album/${ids.PLAYABLE_RELEASE}`, "song-row"],
    ["/review", "review-page"],
    ["/settings", "settings-page"],
  ];
  for (const [path, ready] of pages) {
    await page.goto(path);
    await expect(page.getByTestId(ready).first()).toBeVisible();
    expect(await blockers(page), path).toEqual([]);
  }
});

test("no serious violations with the player, queue, menu and now playing open", async ({ page }) => {
  await playLongSong(page);
  await page.getByTestId("player-toggle").click();
  await page.getByTestId("queue-toggle").click();
  await expect(page.getByTestId("queue-panel")).toBeVisible();
  await settled(page, "queue-panel");
  expect(await blockers(page), "queue").toEqual([]);

  await page.getByTestId("song-row").first().hover();
  await page.getByTestId("track-menu").first().click();
  await expect(page.getByTestId("context-menu")).toBeVisible();
  await settled(page, "context-menu");
  expect(await blockers(page), "menu").toEqual([]);
  await page.keyboard.press("Escape");

  await page.getByTestId("open-now-playing").click();
  await expect(page.getByTestId("now-playing")).toBeVisible();
  await settled(page, "now-playing");
  expect(await blockers(page), "now playing").toEqual([]);
});

test("the skip link and focus rings are reachable by keyboard", async ({ page }) => {
  await page.goto("/library?tab=songs");
  await expect(page.getByTestId("song-row").first()).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.locator(":focus");
  await expect(skip).toHaveText(/skip/i);
  await page.keyboard.press("Tab");
  const outline = await page.locator(":focus").evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe("none");
});
