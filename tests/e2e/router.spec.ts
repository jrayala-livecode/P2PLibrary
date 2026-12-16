import { expect, test } from "@playwright/test";
import { getIds } from "./helpers";

test("artist to suggested artist swaps the content; history buttons match the browser", async ({
  page,
  request,
}) => {
  const ids = await getIds(request);
  await page.goto(`/artist/${ids.ARTIST}`);
  const name = page.getByTestId("artist-name");
  await expect(name).toHaveText("Test Artist");
  await expect(page.getByTestId("nav-back")).toBeDisabled();
  await expect(page.getByTestId("nav-forward")).toBeDisabled();

  await page.getByTestId("artist-suggested").getByText("Suggested Act").click();
  await expect(name).toHaveText("Suggested Act");
  await expect(page.getByText(/second fictional band/)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/artist/${ids.ARTIST_B}$`));

  await page.getByTestId("nav-back").click();
  await expect(name).toHaveText("Test Artist");
  await expect(page.getByTestId("nav-forward")).toBeEnabled();

  await page.getByTestId("nav-forward").click();
  await expect(name).toHaveText("Suggested Act");
  await expect(page.getByTestId("nav-forward")).toBeDisabled();

  await page.goBack();
  await expect(name).toHaveText("Test Artist");
  await page.goForward();
  await expect(name).toHaveText("Suggested Act");

  // A push from the middle of the stack drops the forward entries.
  await page.goBack();
  await page.getByTestId("nav-home").click();
  await expect(page.getByTestId("home-page")).toBeVisible();
  await expect(page.getByTestId("nav-forward")).toBeDisabled();
  await expect(page.getByTestId("nav-back")).toBeEnabled();
});

test("every route survives a reload", async ({ page, request }) => {
  const ids = await getIds(request);
  const playlist = await request
    .post("/api/playlists", { data: { name: "Deep Link" } })
    .then((r) => r.json());
  const albums = await request.get("/api/library/albums?q=Local%20Album").then((r) => r.json());

  const routes: Array<[string, string, string]> = [
    ["/", "home-page", "songs"],
    ["/explore?q=Test", "search-page", "Test Artist"],
    ["/search/songs?q=Pager", "search-all-page", "Pager Song 001"],
    ["/search/artists?q=Pager", "search-all-page", "Pager Band"],
    ["/library?tab=albums&sort=title", "library-page", "Local Album"],
    ["/library?tab=artists", "library-page", "Atlas 000"],
    [`/library/album/${encodeURIComponent(albums.items[0].key)}`, "album-page", "Owned Track"],
    [`/artist/${ids.ARTIST}`, "artist-page", "Test Artist"],
    [`/album/${ids.RELEASE}`, "album-page", "Test Album"],
    [`/album/rg/${ids.PLAYABLE_RELEASE}`, "album-page", "Playable Album"],
    [`/playlist/${playlist.id}`, "playlist-page", "Deep Link"],
    ["/review", "review-page", "Needs review"],
    ["/settings", "settings-page", "Format preference"],
  ];

  for (const [path, testid, text] of routes) {
    await page.goto(path);
    await expect(page.getByTestId(testid), path).toContainText(text);
    await page.reload();
    await expect(page.getByTestId(testid), `${path} after reload`).toContainText(text);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
  }
  await request.delete(`/api/playlists/${playlist.id}`);
});

test("tab and sort changes rewrite the URL without adding history entries", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-library").click();
  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await page.getByTestId("library-sort").selectOption("artist");
  await expect(page).toHaveURL(/\/library\?tab=songs&sort=artist$/);

  await page.getByTestId("nav-back").click();
  await expect(page.getByTestId("home-page")).toBeVisible();
  await page.getByTestId("nav-forward").click();
  await expect(page).toHaveURL(/\/library\?tab=songs&sort=artist$/);
  await expect(page.getByTestId("library-sort")).toHaveValue("artist");
});
