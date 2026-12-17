<script lang="ts">
  import { untrack } from "svelte";
  import { onMount } from "svelte";
  import { api } from "./lib/api";
  import { downloads } from "./lib/downloads.svelte";
  import { router } from "./lib/router.svelte";
  import { selection } from "./lib/selection.svelte";
  import { onPlayerKey } from "./lib/shortcuts";
  import { ui } from "./lib/ui.svelte";
  import AddToPlaylistSheet from "./components/AddToPlaylistSheet.svelte";
  import ContextMenu from "./components/ContextMenu.svelte";
  import NavRail from "./components/NavRail.svelte";
  import NowPlaying from "./components/NowPlaying.svelte";
  import PlayerBar from "./components/PlayerBar.svelte";
  import QueuePanel from "./components/QueuePanel.svelte";
  import ScrollPane from "./components/ScrollPane.svelte";
  import SelectionBar from "./components/SelectionBar.svelte";
  import Toast from "./components/Toast.svelte";
  import TopBar from "./components/TopBar.svelte";
  import AlbumPage from "./routes/AlbumPage.svelte";
  import ArtistPage from "./routes/ArtistPage.svelte";
  import DownloadsPage from "./routes/DownloadsPage.svelte";
  import ExplorePage from "./routes/ExplorePage.svelte";
  import HomePage from "./routes/HomePage.svelte";
  import LibraryPage from "./routes/LibraryPage.svelte";
  import PlaylistPage from "./routes/PlaylistPage.svelte";
  import ReviewPage from "./routes/ReviewPage.svelte";
  import SearchAllPage from "./routes/SearchAllPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import SongPage from "./routes/SongPage.svelte";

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

  /** Navigating away closes whatever was layered over the page. */
  $effect(() => {
    router.key;
    ui.nowPlayingOpen = false;
    // Untracked, or the effect would re-run on every pick and undo it.
    untrack(selection.clear);
  });
</script>

<svelte:window onkeydown={onPlayerKey} />

<div class="shell">
  <a class="skip" href="#main">Skip to content</a>
  <NavRail />

  <div class="stage">
    <TopBar />
    {#if shareWarning}
      <p class="banner" role="alert" data-testid="share-warning">{shareWarning}</p>
    {/if}
    <ScrollPane>
      {#key router.key}
        <main class="page" id="main" tabindex="-1">
          {#if route.name === "home"}
            <HomePage />
          {:else if route.name === "explore"}
            <ExplorePage q={route.q} />
          {:else if route.name === "search"}
            <SearchAllPage kind={route.kind} q={route.q} />
          {:else if route.name === "library"}
            <LibraryPage {route} />
          {:else if route.name === "artist"}
            <ArtistPage id={route.id} />
          {:else if route.name === "album"}
            <AlbumPage id={route.id} source={route.source} />
          {:else if route.name === "song"}
            <SongPage id={route.id} />
          {:else if route.name === "playlist"}
            <PlaylistPage id={route.id} />
          {:else if route.name === "downloads"}
            <DownloadsPage />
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
  {#if selection.active}<SelectionBar />{/if}
  <div class="player"><PlayerBar /></div>
  {#if ui.nowPlayingOpen}<NowPlaying />{/if}
  {#if ui.playlistFor}<AddToPlaylistSheet tracks={ui.playlistFor} />{/if}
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
    z-index: 36;
  }
  main {
    outline: none;
  }
  .banner {
    padding: var(--space-2) var(--page-pad);
    background: #3a1212;
    color: #ffd6d6;
    font-size: var(--fs-sm);
  }
  .skip {
    position: fixed;
    top: -100px;
    left: var(--space-3);
    z-index: 100;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    background: #fff;
    color: #030303;
  }
  .skip:focus {
    top: var(--space-2);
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
