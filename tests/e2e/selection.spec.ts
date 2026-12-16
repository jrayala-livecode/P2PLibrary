import { expect, test, type Page } from "@playwright/test";
import { getIds, playAlbum, resetServer, row } from "./helpers";

const newPlaylist = (request: Parameters<typeof resetServer>[0], name: string) =>
  request.post("/api/playlists", { data: { name } }).then((r) => r.json());
const titles = (request: Parameters<typeof resetServer>[0], id: string) =>
  request
    .get(`/api/playlists/${id}/tracks`)
    .then((r) => r.json())
    .then((page) => page.items.map((t: { title: string }) => t.title));
const pick = (page: Page, name: RegExp) =>
  page.getByTestId("playlist-sheet").getByRole("button", { name }).click();

test.beforeEach(async ({ request }) => {
  await resetServer(request);
});

test("each row has its own add-to-queue and add-to-playlist buttons", async ({ page, request }) => {
  const pl = await newPlaylist(request, "Row Mix");
  await playAlbum(page, await getIds(request));
  await page.goto("/library?tab=songs&q=Long%20Song");
  await row(page, 0).hover();
  await row(page, 0).getByTestId("row-add-queue").click();
  await expect(page.getByText("Added to queue")).toBeVisible();
  await page.getByTestId("queue-toggle").click();
  await expect(page.getByTestId("queue-item")).toHaveCount(4);

  await row(page, 0).hover();
  await row(page, 0).getByTestId("row-add-playlist").click();
  await pick(page, /Row Mix/);
  await expect(page.getByText("Added to Row Mix")).toBeVisible();
  expect(await titles(request, pl.id)).toEqual(["Long Song"]);
});

test("an album header adds the whole album to the queue and to a playlist", async ({ page, request }) => {
  const ids = await getIds(request);
  const pl = await newPlaylist(request, "Album Mix");
  await playAlbum(page, ids);
  await page.goto(`/album/${ids.PARTIAL_RELEASE}`);
  await expect(page.getByTestId("album-tracks").getByTestId("song-row")).toHaveCount(4);

  // The queue takes what can play now: two album songs and the bonus track.
  await page.getByTestId("collection-add-queue").click();
  await expect(page.getByText("Added 3 songs to queue")).toBeVisible();

  await page.getByTestId("collection-add-playlist").click();
  await expect(page.getByTestId("playlist-sheet")).toContainText("Add 5 songs to playlist");
  await pick(page, /Album Mix/);
  await expect(page.getByText("Added 5 songs to Album Mix")).toBeVisible();
  expect(await titles(request, pl.id)).toHaveLength(5);

  await page.getByTestId("collection-add-playlist").click();
  await pick(page, /Album Mix/);
  await expect(page.getByText("Already in Album Mix")).toBeVisible();
});

test("artist and playlist headers offer the same buttons", async ({ page, request }) => {
  const ids = await getIds(request);
  const pl = await newPlaylist(request, "Source");
  const songs = await request.get("/api/library/tracks?sort=title&q=Playable").then((r) => r.json());
  await request.post(`/api/playlists/${pl.id}/tracks`, { data: { tracks: songs.items } });

  await page.goto(`/playlist/${pl.id}`);
  await expect(page.getByTestId("playlist-count")).toHaveText("3 songs");
  await page.getByTestId("collection-add-queue").click();
  await expect(page.getByText("Added 3 songs to queue")).toBeVisible();

  await page.goto(`/artist/${ids.ARTIST_PLAYER}`);
  await expect(page.getByTestId("artist-name")).toHaveText("Player Artist");
  await expect(page.getByTestId("collection-add-queue")).toBeEnabled();
  await expect(page.getByTestId("collection-add-playlist")).toBeEnabled();
});

test("Ctrl- and Shift-click select songs for a bulk add", async ({ page, request }) => {
  const pl = await newPlaylist(request, "Picked");
  await page.goto("/library?tab=songs&sort=title&q=Seed%20Song%20000");
  await expect(row(page, 0)).toContainText("Seed Song 0000");
  const cell = (i: number) => row(page, i).locator(".main .title");

  await cell(1).click({ modifiers: ["ControlOrMeta"] });
  await expect(page.getByTestId("selection-bar")).toBeVisible();
  await expect(row(page, 1)).toHaveAttribute("aria-selected", "true");
  await cell(4).click({ modifiers: ["Shift"] });
  await expect(page.getByTestId("selection-count")).toHaveText("4 songs selected");

  // While songs are selected a plain click selects too, and nothing starts playing.
  await cell(6).click();
  await cell(2).click();
  await expect(page.getByTestId("selection-count")).toHaveText("4 songs selected");
  await expect(row(page, 2)).toHaveAttribute("aria-selected", "false");
  await expect(page.getByTestId("player-bar")).not.toHaveAttribute("data-status", "ready");

  await page.getByTestId("selection-add-playlist").click();
  await pick(page, /Picked/);
  await expect(page.getByText("Added 4 songs to Picked")).toBeVisible();
  await expect(page.getByTestId("selection-bar")).toHaveCount(0);
  expect(await titles(request, pl.id)).toEqual([
    "Seed Song 0001",
    "Seed Song 0003",
    "Seed Song 0004",
    "Seed Song 0006",
  ]);
});

test("the keyboard selects with x and Escape clears", async ({ page }) => {
  await page.goto("/library?tab=songs&sort=title&q=Seed%20Song%20000");
  await expect(row(page, 0)).toBeVisible();
  await row(page, 0).focus();
  await page.keyboard.press("x");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+X");
  await expect(page.getByTestId("selection-count")).toHaveText("3 songs selected");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("selection-bar")).toHaveCount(0);
  await expect(row(page, 0)).toHaveAttribute("aria-selected", "false");

  await row(page, 0).focus();
  await page.keyboard.press("x");
  await expect(page.getByTestId("selection-bar")).toBeVisible();
  await page.getByTestId("nav-home").click();
  await expect(page.getByTestId("selection-bar")).toHaveCount(0);
});

test("the queue can be saved as a new playlist", async ({ page, request }) => {
  await playAlbum(page, await getIds(request));
  await page.getByTestId("queue-toggle").click();
  await page.getByTestId("queue-save").click();
  const sheet = page.getByTestId("playlist-sheet");
  await expect(sheet).toContainText("Add 3 songs to playlist");
  await sheet.getByLabel("New playlist name").fill("From Queue");
  await sheet.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText("Added 3 songs to From Queue")).toBeVisible();

  const lists = await request.get("/api/playlists").then((r) => r.json());
  expect(lists).toHaveLength(1);
  expect(await titles(request, lists[0].id)).toEqual(["Playable 1", "Playable 2", "Playable 3"]);
});
