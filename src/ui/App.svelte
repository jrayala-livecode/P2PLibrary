<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "./lib/api";
  import { playTrack } from "./lib/player";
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

  let shareWarning = $state("");
  let addTrack = $state<CatalogTrack | null>(null);
  const route = $derived(router.route);

  onMount(async () => {
    try {
      const health = await api<{
        checks: Array<{ name: string; ok: boolean; detail?: string }>;
      }>("/api/health");
      const shares = health.checks.find((c) => c.name === "slskd_shares");
      if (shares && !shares.ok) shareWarning = shares.detail ?? "";
    } catch {
      /* the banner is advisory */
    }
  });

  const toArtist = (id: string) => router.navigate({ name: "artist", id });
  const toAlbum = (id: string) => router.navigate({ name: "album", id, source: "release-group" });
  const toPlaylist = (id: string) => router.navigate({ name: "playlist", id });
  const onAdd = (t: CatalogTrack) => (addTrack = t);

  function onPlay(t: CatalogTrack, queue?: string[]) {
    void playTrack({
      recordingMbid: t.recordingMbid,
      releaseMbid: t.releaseMbid,
      title: t.title,
      artist: t.artistName,
      artistMbid: t.artistMbid,
      coverUrl: t.coverUrl,
      queue,
    });
  }
</script>

<div class="shell">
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

  <div class="player"><PlayerBar onArtist={toArtist} /></div>
  {#if addTrack}
    <AddToPlaylistSheet track={addTrack} onClose={() => (addTrack = null)} />
  {/if}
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
