<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "./lib/api";
  import { downloads } from "./lib/downloads.svelte";
  import type { TrackItem } from "./lib/items";
  import { playback } from "./lib/playback.svelte";
  import { onPlayerKey } from "./lib/shortcuts";
  import { ui } from "./lib/ui.svelte";
  import { router } from "./lib/router.svelte";
  import type { CatalogTrack } from "./lib/types";
  import HomePage from "./routes/HomePage.svelte";
  import SearchPage from "./routes/SearchPage.svelte";
  import ArtistPage from "./routes/ArtistPage.svelte";
  import AlbumPage from "./routes/AlbumPage.svelte";
  import LibraryPage from "./routes/LibraryPage.svelte";
  import PlaylistPage from "./routes/PlaylistPage.svelte";
  import ReviewPage from "./routes/ReviewPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import PlayerBar from "./components/PlayerBar.svelte";
  import AddToPlaylistSheet from "./components/AddToPlaylistSheet.svelte";
  import NavRail from "./components/NavRail.svelte";
  import ScrollPane from "./components/ScrollPane.svelte";
  import TopBar from "./components/TopBar.svelte";
  import ContextMenu from "./components/ContextMenu.svelte";
  import NowPlaying from "./components/NowPlaying.svelte";
  import QueuePanel from "./components/QueuePanel.svelte";
  import Toast from "./components/Toast.svelte";

  let shareWarning = $state("");
  const route = $derived(router.route);

  onMount(() => {
    downloads.start();
    void checkShares();
    return downloads.stop;
  });

  async function checkShares() {
    try {
      const health = await api<{
        checks: Array<{ name: string; ok: boolean; detail?: string }>;
      }>("/api/health");
      const shares = health.checks.find((c) => c.name === "slskd_shares");
      if (shares && !shares.ok) shareWarning = shares.detail ?? "";
    } catch {
      /* the banner is advisory */
    }
  }

  const toArtist = (id: string) => router.navigate({ name: "artist", id });
  const toAlbum = (id: string) => router.navigate({ name: "album", id, source: "release-group" });
  const toPlaylist = (id: string) => router.navigate({ name: "playlist", id });
  /** Bridges the pre-overhaul pages to the new player until they are rebuilt. */
  const asItem = (t: CatalogTrack): TrackItem => ({
    recordingMbid: t.recordingMbid,
    title: t.title,
    artistName: t.artistName,
    artistMbid: t.artistMbid ?? null,
    releaseMbid: t.releaseMbid ?? null,
    releaseGroupMbid: t.releaseGroupMbid ?? null,
    albumTitle: null,
    coverUrl: t.coverUrl ?? null,
    durationSec: t.durationSec ?? null,
    availability: t.availability === "partial" ? "missing" : t.availability,
    jobId: t.jobId ?? null,
    progress: null,
  });
  const onAdd = (t: CatalogTrack) => (ui.playlistFor = asItem(t));
  const onPlay = (t: CatalogTrack) => playback.playTracks([asItem(t)]);
</script>

<svelte:window onkeydown={onPlayerKey} />

<div class="shell" class:queue-open={ui.queueOpen}>
  <NavRail />

  <div class="stage">
    <TopBar />
    {#if shareWarning}
      <p class="banner" data-testid="share-warning">{shareWarning}</p>
    {/if}
    <ScrollPane>
      {#key router.key}
        <main class="page">
          {#if route.name === "home"}
            <HomePage
              {onPlay}
              {onAdd}
              onExplore={() => router.navigate({ name: "explore", q: "" })}
              onLibrary={() => router.navigate("/library")}
              onArtist={toArtist}
            />
          {:else if route.name === "explore" || route.name === "search"}
            {#key route.q}
              <SearchPage query={route.q} kick={route.q ? 1 : 0} onArtist={toArtist} {onPlay} {onAdd} />
            {/key}
          {:else if route.name === "artist"}
            <ArtistPage
              id={route.id}
              onAlbum={toAlbum}
              onArtist={toArtist}
              onBack={router.back}
              {onPlay}
              {onAdd}
            />
          {:else if route.name === "album"}
            <AlbumPage id={route.id} onBack={router.back} {onPlay} {onAdd} onArtist={toArtist} />
          {:else if route.name === "playlist"}
            <PlaylistPage id={route.id} onBack={router.back} {onPlay} {onAdd} onArtist={toArtist} />
          {:else if route.name === "library"}
            <LibraryPage {onPlay} {onAdd} onArtist={toArtist} onPlaylist={toPlaylist} />
          {:else if route.name === "review"}
            <ReviewPage />
          {:else if route.name === "settings"}
            <SettingsPage />
          {/if}
        </main>
      {/key}
    </ScrollPane>
  </div>

  {#if ui.queueOpen}<QueuePanel />{/if}
  <div class="player"><PlayerBar /></div>
  {#if ui.nowPlayingOpen}<NowPlaying />{/if}
  {#if ui.playlistFor}<AddToPlaylistSheet track={ui.playlistFor} />{/if}
  <ContextMenu />
  <Toast />
</div>

<style>
  .shell {
    height: 100dvh;
    display: grid;
    grid-template-columns: var(--rail-w) minmax(0, 1fr) auto;
    grid-template-rows: minmax(0, 1fr) var(--player-h) var(--tabbar-h);
    background: var(--bg);
  }
  .shell > :global(.rail) {
    grid-area: 1 / 1;
  }
  .stage {
    grid-area: 1 / 2;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .shell > :global(.panel) {
    grid-area: 1 / 3;
  }
  .player {
    grid-area: 2 / 1 / 3 / -1;
    min-width: 0;
  }
  .banner {
    padding: var(--space-2) var(--page-pad);
    color: var(--danger);
    font-size: var(--fs-sm);
  }
  @media (max-width: 767px) {
    .shell {
      grid-template-columns: minmax(0, 1fr);
    }
    .shell > :global(.rail) {
      grid-area: 3 / 1;
    }
    .stage {
      grid-area: 1 / 1;
    }
  }
</style>
