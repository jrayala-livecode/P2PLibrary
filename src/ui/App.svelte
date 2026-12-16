<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "./lib/api";
  import { playTrack } from "./lib/player";
  import HomePage from "./routes/HomePage.svelte";
  import SearchPage from "./routes/SearchPage.svelte";
  import ArtistPage from "./routes/ArtistPage.svelte";
  import AlbumPage from "./routes/AlbumPage.svelte";
  import LibraryPage from "./routes/LibraryPage.svelte";
  import ReviewPage from "./routes/ReviewPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import PlayerBar from "./components/PlayerBar.svelte";

  type Route =
    | { name: "home" }
    | { name: "explore" }
    | { name: "artist"; id: string }
    | { name: "album"; id: string }
    | { name: "library" }
    | { name: "review" }
    | { name: "settings" };

  let route: Route = $state({ name: "home" });
  let shareWarning = $state("");
  let searchQ = $state("");
  let searchKick = $state(0);

  onMount(async () => {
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

  function go(r: Route) {
    route = r;
  }

  function submitTopSearch(e: Event) {
    e.preventDefault();
    const q = searchQ.trim();
    if (!q) return;
    go({ name: "explore" });
    searchKick += 1;
  }

  let navName = $derived(
    route.name === "artist" || route.name === "album" ? "explore" : route.name,
  );
</script>

<div class="shell">
  <aside class="rail" aria-label="Primary">
    <button type="button" class="brand" onclick={() => go({ name: "home" })}>P2PLibrary</button>
    <nav>
      <button
        type="button"
        data-testid="nav-home"
        class:active={navName === "home"}
        onclick={() => go({ name: "home" })}
      >
        Home
      </button>
      <button
        type="button"
        data-testid="nav-search"
        class:active={navName === "explore"}
        onclick={() => go({ name: "explore" })}
      >
        Explore
      </button>
      <button
        type="button"
        data-testid="nav-library"
        class:active={navName === "library"}
        onclick={() => go({ name: "library" })}
      >
        Library
      </button>
      <div class="rail-gap"></div>
      <button
        type="button"
        data-testid="nav-review"
        class:active={navName === "review"}
        onclick={() => go({ name: "review" })}
      >
        Review
      </button>
      <button
        type="button"
        data-testid="nav-settings"
        class:active={navName === "settings"}
        onclick={() => go({ name: "settings" })}
      >
        Settings
      </button>
    </nav>
  </aside>

  <div class="stage">
    <header class="topbar">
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
          onPlay={(t) => playTrack(t)}
          onExplore={() => go({ name: "explore" })}
          onLibrary={() => go({ name: "library" })}
        />
      {:else if route.name === "explore"}
        <SearchPage
          query={searchQ}
          kick={searchKick}
          onQuery={(q) => (searchQ = q)}
          onArtist={(id) => go({ name: "artist", id })}
          onPlay={(t) => playTrack(t)}
        />
      {:else if route.name === "artist"}
        <ArtistPage
          id={route.id}
          onAlbum={(id) => go({ name: "album", id })}
          onBack={() => go({ name: "explore" })}
        />
      {:else if route.name === "album"}
        <AlbumPage
          id={route.id}
          onBack={() => go({ name: "explore" })}
          onPlay={(t) => playTrack(t)}
        />
      {:else if route.name === "library"}
        <LibraryPage onPlay={(t) => playTrack(t)} />
      {:else if route.name === "review"}
        <ReviewPage />
      {:else if route.name === "settings"}
        <SettingsPage />
      {/if}
    </main>
  </div>

  <PlayerBar />
</div>

<style>
  .shell {
    min-height: 100vh;
    display: grid;
    grid-template-columns: var(--rail-w) 1fr;
    padding-bottom: calc(var(--player-h) + 0.5rem);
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
    padding: 0.25rem 0.5rem;
    font-size: 1.15rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    text-align: left;
  }

  nav {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  nav button {
    border: 0;
    background: transparent;
    text-align: left;
    padding: 0.7rem 0.85rem;
    border-radius: var(--radius-sm);
    color: var(--muted);
    font-weight: 500;
  }

  nav button.active {
    background: color-mix(in srgb, #fff 55%, var(--bg-rail));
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
    padding: var(--space-2) 0 var(--space-4);
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(10px);
  }

  .search-pill {
    max-width: 42rem;
    margin: 0 auto;
  }

  .search-pill input {
    width: 100%;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 0.85rem 1.35rem;
    box-shadow: 0 1px 0 color-mix(in srgb, var(--ink) 4%, transparent);
  }

  main {
    max-width: 1100px;
    margin: 0 auto;
  }

  .banner {
    max-width: 1100px;
    margin: 0 auto var(--space-3);
    color: var(--danger);
    font-size: var(--fs-sm);
  }

  @media (max-width: 860px) {
    .shell {
      grid-template-columns: 1fr;
    }

    .rail {
      position: sticky;
      top: 0;
      z-index: 6;
      height: auto;
      flex-direction: row;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      border-right: 0;
      border-bottom: 1px solid var(--line);
      overflow-x: auto;
    }

    nav {
      flex-direction: row;
      align-items: center;
    }

    .rail-gap {
      width: var(--space-2);
      height: auto;
    }

    .stage {
      padding: var(--space-3);
    }

    .search-pill {
      display: none;
    }
  }
</style>
