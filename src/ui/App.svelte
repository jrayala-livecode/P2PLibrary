<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "./lib/api";
  import { playTrack } from "./lib/player";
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

  type Route =
    | { name: "home" }
    | { name: "explore" }
    | { name: "artist"; id: string }
    | { name: "album"; id: string }
    | { name: "playlist"; id: string }
    | { name: "library" }
    | { name: "review" }
    | { name: "settings" };

  let stack = $state<Route[]>([{ name: "home" }]);
  let idx = $state(0);
  let route = $derived(stack[idx]);
  let shareWarning = $state("");
  let searchQ = $state("");
  let searchKick = $state(0);
  let addTrack = $state<CatalogTrack | null>(null);

  function pathFor(r: Route): string {
    switch (r.name) {
      case "home":
        return "/";
      case "explore":
        return "/explore";
      case "artist":
        return `/artist/${r.id}`;
      case "album":
        return `/album/${r.id}`;
      case "playlist":
        return `/playlist/${r.id}`;
      default:
        return `/${r.name}`;
    }
  }

  function parsePath(path: string): Route {
    if (path === "/" || path === "") return { name: "home" };
    if (path === "/explore") return { name: "explore" };
    if (path === "/library") return { name: "library" };
    if (path === "/review") return { name: "review" };
    if (path === "/settings") return { name: "settings" };
    const artist = path.match(/^\/artist\/([^/]+)/);
    if (artist) return { name: "artist", id: artist[1] };
    const album = path.match(/^\/album\/([^/]+)/);
    if (album) return { name: "album", id: album[1] };
    const pl = path.match(/^\/playlist\/([^/]+)/);
    if (pl) return { name: "playlist", id: pl[1] };
    return { name: "home" };
  }

  function push(r: Route) {
    stack = [...stack.slice(0, idx + 1), r];
    idx = stack.length - 1;
    history.pushState(r, "", pathFor(r));
  }

  function back() {
    if (idx <= 0) return;
    idx -= 1;
    history.pushState(stack[idx], "", pathFor(stack[idx]));
  }

  function goRail(r: Route) {
    stack = [r];
    idx = 0;
    history.pushState(r, "", pathFor(r));
  }

  onMount(async () => {
    const initial = parsePath(location.pathname);
    stack = [initial];
    idx = 0;
    history.replaceState(initial, "", pathFor(initial));
    window.addEventListener("popstate", (e) => {
      const r = (e.state as Route) || parsePath(location.pathname);
      stack = [r];
      idx = 0;
    });
    try {
      const health = await api<{
        checks: Array<{ name: string; ok: boolean; detail?: string }>;
      }>("/api/health");
      const shares = health.checks.find((c) => c.name === "slskd_shares");
      if (shares && !shares.ok) shareWarning = shares.detail ?? "";
    } catch {
      /* ignore */
    }
  });

  function submitTopSearch(e: Event) {
    e.preventDefault();
    if (!searchQ.trim()) return;
    push({ name: "explore" });
    searchKick += 1;
  }

  function handlePlay(t: CatalogTrack, queue?: string[]) {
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

  let navName = $derived(
    route.name === "artist" || route.name === "album" || route.name === "playlist"
      ? "explore"
      : route.name,
  );
</script>

<div class="shell">
  <aside class="rail" aria-label="Primary">
    <button type="button" class="brand" onclick={() => goRail({ name: "home" })}>P2PLibrary</button>
    <nav>
      <button
        type="button"
        data-testid="nav-home"
        class:active={navName === "home"}
        onclick={() => goRail({ name: "home" })}>Home</button
      >
      <button
        type="button"
        data-testid="nav-search"
        class:active={navName === "explore"}
        onclick={() => goRail({ name: "explore" })}>Explore</button
      >
      <button
        type="button"
        data-testid="nav-library"
        class:active={route.name === "library" || route.name === "playlist"}
        onclick={() => goRail({ name: "library" })}>Library</button
      >
      <div class="rail-gap"></div>
      <button
        type="button"
        data-testid="nav-review"
        class:active={route.name === "review"}
        onclick={() => goRail({ name: "review" })}>Review</button
      >
      <button
        type="button"
        data-testid="nav-settings"
        class:active={route.name === "settings"}
        onclick={() => goRail({ name: "settings" })}>Settings</button
      >
    </nav>
  </aside>

  <div class="stage">
    <header class="topbar">
      {#if idx > 0}
        <button type="button" class="hist" onclick={back}>←</button>
      {/if}
      <form class="search-pill" onsubmit={submitTopSearch}>
        <input
          data-testid="search-input"
          type="search"
          placeholder="Search songs, albums, artists"
          bind:value={searchQ}
        />
      </form>
    </header>

    {#if shareWarning}
      <p class="banner" data-testid="share-warning">{shareWarning}</p>
    {/if}

    <main>
      {#if route.name === "home"}
        <HomePage
          onPlay={handlePlay}
          onExplore={() => goRail({ name: "explore" })}
          onLibrary={() => goRail({ name: "library" })}
          onAdd={(t) => (addTrack = t)}
          onArtist={(id) => push({ name: "artist", id })}
        />
      {:else if route.name === "explore"}
        <SearchPage
          query={searchQ}
          kick={searchKick}
          onQuery={(q) => (searchQ = q)}
          onArtist={(id) => push({ name: "artist", id })}
          onPlay={handlePlay}
          onAdd={(t) => (addTrack = t)}
        />
      {:else if route.name === "artist"}
        <ArtistPage
          id={route.id}
          onAlbum={(id) => push({ name: "album", id })}
          onArtist={(id) => push({ name: "artist", id })}
          onBack={back}
          onPlay={handlePlay}
          onAdd={(t) => (addTrack = t)}
        />
      {:else if route.name === "album"}
        <AlbumPage
          id={route.id}
          onBack={back}
          onPlay={handlePlay}
          onAdd={(t) => (addTrack = t)}
          onArtist={(id) => push({ name: "artist", id })}
        />
      {:else if route.name === "playlist"}
        <PlaylistPage
          id={route.id}
          onBack={back}
          onPlay={handlePlay}
          onAdd={(t) => (addTrack = t)}
          onArtist={(id) => push({ name: "artist", id })}
        />
      {:else if route.name === "library"}
        <LibraryPage
          onPlay={handlePlay}
          onAdd={(t) => (addTrack = t)}
          onArtist={(id) => push({ name: "artist", id })}
          onPlaylist={(id) => push({ name: "playlist", id })}
        />
      {:else if route.name === "review"}
        <ReviewPage />
      {:else if route.name === "settings"}
        <SettingsPage />
      {/if}
    </main>
  </div>

  <PlayerBar onArtist={(id) => push({ name: "artist", id })} />
  {#if addTrack}
    <AddToPlaylistSheet track={addTrack} onClose={() => (addTrack = null)} />
  {/if}
</div>

<style>
  .shell {
    min-height: 100vh;
    display: grid;
    grid-template-columns: var(--rail-w) 1fr;
    padding-bottom: calc(var(--player-h) + 0.35rem);
    background: var(--bg);
  }
  .rail {
    position: sticky;
    top: 0;
    align-self: start;
    height: 100vh;
    padding: var(--space-4) var(--space-3);
    background: var(--bg-rail);
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .brand {
    border: 0;
    background: transparent;
    padding: 0.25rem 0.55rem;
    font-size: 1.15rem;
    font-weight: 700;
    text-align: left;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  nav button {
    text-align: left;
    padding: 0.7rem 0.85rem;
    border-radius: var(--radius-sm);
    color: var(--muted);
    font-weight: 600;
  }
  nav button.active {
    background: var(--bg-highlight);
    color: var(--ink);
  }
  .rail-gap {
    height: var(--space-3);
  }
  .stage {
    min-width: 0;
    padding: var(--space-3) var(--space-5) var(--space-5);
  }
  .topbar {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) 0 var(--space-4);
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(10px);
  }
  .hist {
    color: var(--ink);
    background: var(--bg-elevated);
    border-radius: 50%;
    width: 2.2rem;
    height: 2.2rem;
  }
  .search-pill {
    flex: 1;
    max-width: 42rem;
    margin: 0 auto;
  }
  .search-pill input {
    width: 100%;
    background: #242424;
    border: 1px solid transparent;
    border-radius: var(--radius);
    padding: 0.85rem 1.35rem;
  }
  .search-pill input:focus {
    border-color: #fff;
  }
  main {
    max-width: var(--max);
    margin: 0 auto;
  }
  .banner {
    color: var(--danger);
    font-size: var(--fs-sm);
  }
  @media (max-width: 860px) {
    .shell {
      grid-template-columns: 1fr;
    }
    .rail {
      position: sticky;
      height: auto;
      flex-direction: row;
      overflow-x: auto;
      border-right: 0;
      border-bottom: 1px solid var(--line);
    }
    nav {
      flex-direction: row;
    }
    .search-pill {
      display: none;
    }
    .stage {
      padding: var(--space-3);
    }
  }
</style>
