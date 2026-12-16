<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "./lib/api";
  import { playTrack, player } from "./lib/player";
  import SearchPage from "./routes/SearchPage.svelte";
  import ArtistPage from "./routes/ArtistPage.svelte";
  import AlbumPage from "./routes/AlbumPage.svelte";
  import LibraryPage from "./routes/LibraryPage.svelte";
  import ReviewPage from "./routes/ReviewPage.svelte";
  import SettingsPage from "./routes/SettingsPage.svelte";
  import PlayerBar from "./components/PlayerBar.svelte";

  type Route =
    | { name: "search" }
    | { name: "artist"; id: string }
    | { name: "album"; id: string }
    | { name: "library" }
    | { name: "review" }
    | { name: "settings" };

  let route: Route = $state({ name: "search" });
  let shareWarning = $state("");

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
</script>

<div class="shell">
  <header class="top">
    <button type="button" class="brand" onclick={() => go({ name: "search" })}>P2PLibrary</button>
    <nav>
      <button data-testid="nav-search" class:active={route.name === "search"} onclick={() => go({ name: "search" })}>Search</button>
      <button data-testid="nav-library" class:active={route.name === "library"} onclick={() => go({ name: "library" })}>Library</button>
      <button data-testid="nav-review" class:active={route.name === "review"} onclick={() => go({ name: "review" })}>Review</button>
      <button data-testid="nav-settings" class:active={route.name === "settings"} onclick={() => go({ name: "settings" })}>Settings</button>
    </nav>
  </header>

  {#if shareWarning}
    <p class="banner" data-testid="share-warning">{shareWarning}</p>
  {/if}

  <main>
    {#if route.name === "search"}
      <SearchPage
        onArtist={(id) => go({ name: "artist", id })}
        onPlay={(t) => playTrack(t)}
      />
    {:else if route.name === "artist"}
      <ArtistPage
        id={route.id}
        onAlbum={(id) => go({ name: "album", id })}
        onBack={() => go({ name: "search" })}
      />
    {:else if route.name === "album"}
      <AlbumPage
        id={route.id}
        onBack={() => go({ name: "search" })}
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

  <PlayerBar />
</div>

<style>
  .shell {
    min-height: 100vh;
    padding: var(--space-5) var(--space-4) calc(var(--player-h) + var(--space-5));
  }

  .top {
    max-width: var(--max);
    margin: 0 auto var(--space-5);
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-4);
  }

  .brand {
    font-size: var(--fs-lg);
    font-weight: 600;
    letter-spacing: -0.02em;
    cursor: pointer;
    border: 0;
    background: transparent;
    padding: 0;
  }

  nav {
    display: flex;
    gap: var(--space-2);
    flex-wrap: wrap;
  }

  nav button {
    border: 0;
    border-bottom: 1px solid transparent;
    padding: 0.35rem 0.15rem;
    color: var(--muted);
    background: transparent;
  }

  nav button.active {
    color: var(--ink);
    border-bottom-color: var(--ink);
  }

  main {
    max-width: var(--max);
    margin: 0 auto;
  }

  .banner {
    max-width: var(--max);
    margin: 0 auto var(--space-4);
    color: var(--danger);
    font-size: var(--fs-sm);
  }
</style>
