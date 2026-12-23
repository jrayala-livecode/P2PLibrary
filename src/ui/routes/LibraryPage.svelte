<script lang="ts">
  import { untrack } from "svelte";
  import { shuffleLibrary } from "../lib/albumActions";
  import { plural } from "../lib/format";
  import type { AlbumItem, TrackItem } from "../lib/items";
  import { sourceFor } from "../lib/pagedSource.svelte";
  import { router } from "../lib/router.svelte";
  import { DEFAULT_SORT, LIBRARY_TABS, type LibraryTab, type Route } from "../lib/routes";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Chip from "../components/Chip.svelte";
  import Icon from "../components/Icon.svelte";
  import VirtualGrid from "../components/VirtualGrid.svelte";
  import VirtualTrackList from "../components/VirtualTrackList.svelte";
  import LibraryArtists from "./LibraryArtists.svelte";
  import LibraryPlaylists from "./LibraryPlaylists.svelte";
  import { loadRadio, radio } from "../lib/radio.svelte";

  type LibraryRoute = Extract<Route, { name: "library" }>;

  const FILTER_DEBOUNCE_MS = 250;
  const TAB_LABEL: Record<LibraryTab, string> = {
    playlists: "Playlists",
    songs: "Songs",
    albums: "Albums",
    artists: "Artists",
  };
  const SORTS: Partial<Record<LibraryTab, Array<[string, string]>>> = {
    songs: [
      ["added", "Recently added"],
      ["title", "Title"],
      ["artist", "Artist"],
      ["album", "Album"],
    ],
    albums: [
      ["added", "Recently added"],
      ["title", "Title"],
      ["artist", "Artist"],
    ],
  };

  let { route }: { route: LibraryRoute } = $props();

  let filter = $state(untrack(() => route.q));
  let timer: ReturnType<typeof setTimeout> | undefined;

  const sorts = $derived(SORTS[route.tab]);
  const sort = $derived(sorts?.some(([id]) => id === route.sort) ? route.sort : DEFAULT_SORT);
  const query = $derived(
    `?sort=${sort}${route.q ? `&q=${encodeURIComponent(route.q)}` : ""}`,
  );
  const songs = $derived(
    route.tab === "songs" ? sourceFor<TrackItem>(`/api/library/tracks${query}`) : null,
  );
  const albums = $derived(
    route.tab === "albums" ? sourceFor<AlbumItem>(`/api/library/albums${query}`) : null,
  );
  const total = $derived((songs ?? albums)?.total ?? null);

  const go = (patch: Partial<LibraryRoute>) => router.replace({ ...route, ...patch });

  $effect(() => {
    if (route.tab === "playlists") void loadRadio();
  });

  function onFilter() {
    clearTimeout(timer);
    timer = setTimeout(() => go({ q: filter.trim() }), FILTER_DEBOUNCE_MS);
  }
</script>

<section data-testid="library-page">
  <h1>Library</h1>

  <div class="bar">
    <div class="chips" role="group" aria-label="Library section">
      {#each LIBRARY_TABS as tab (tab)}
        <Chip
          selected={tab === route.tab}
          data-testid={tab === "playlists" ? "tab-playlists" : undefined}
          style={tab === "playlists" && route.tab === "playlists"
            ? `background:${radio.color};color:#111`
            : undefined}
          onclick={() => go({ tab, sort: DEFAULT_SORT })}
        >
          {TAB_LABEL[tab]}
        </Chip>
      {/each}
    </div>
    <div class="tools">
      <label class="filter">
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder="Filter {TAB_LABEL[route.tab].toLowerCase()}"
          aria-label="Filter {TAB_LABEL[route.tab].toLowerCase()}"
          data-testid="library-filter"
          bind:value={filter}
          oninput={onFilter}
        />
      </label>
      {#if sorts}
        <label class="sort">
          <Icon name="sort" size={18} />
          <span class="sr-only">Sort by</span>
          <select
            data-testid="library-sort"
            value={sort}
            onchange={(e) => go({ sort: e.currentTarget.value })}
          >
            {#each sorts as [id, label] (id)}<option value={id}>{label}</option>{/each}
          </select>
        </label>
      {/if}
    </div>
  </div>

  {#snippet none()}
    {route.q ? `Nothing matches "${route.q}".` : "Nothing here yet. Play something from Explore."}
  {/snippet}

  {#if route.tab === "playlists"}
    <LibraryPlaylists q={route.q} />
  {:else if route.tab === "artists"}
    <LibraryArtists q={route.q} />
  {:else}
    <div class="summary">
      <span class="muted" data-testid="library-count">
        {total == null ? "Loading" : plural(total, route.tab === "songs" ? "song" : "album")}
      </span>
      {#if route.tab === "songs" && total}
        <button type="button" class="btn btn-ghost" data-testid="shuffle-all" onclick={shuffleLibrary}>
          <Icon name="shuffle" size={18} /> Shuffle
        </button>
      {/if}
    </div>
    {#if songs}
      {#key songs}
        <VirtualTrackList source={songs} label="Songs" empty={none} />
      {/key}
    {:else if albums}
      {#key albums}
        <VirtualGrid source={albums} label="Albums" empty={none}>
          {#snippet card(album)}<AlbumCard {album} />{/snippet}
        </VirtualGrid>
      {/key}
    {/if}
  {/if}
</section>

<style>
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin: var(--space-3) 0;
  }
  .tools {
    display: flex;
    gap: var(--space-2);
  }
  .filter,
  .sort {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 36px;
    padding: 0 12px;
    border-radius: var(--radius-md);
    background: var(--bg-highlight);
    color: var(--muted);
  }
  .filter:focus-within,
  .sort:focus-within {
    outline: 2px solid #fff;
  }
  .filter input {
    width: 180px;
    color: var(--ink);
  }
  select {
    border: 0;
    background: transparent;
    color: var(--ink);
    outline: none;
  }
  option {
    background: #212121;
  }
  .summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 36px;
    margin-bottom: var(--space-2);
  }
  .summary .btn {
    height: 32px;
    font-size: var(--fs-sm);
  }
  @media (max-width: 767px) {
    .tools {
      width: 100%;
    }
    .filter {
      flex: 1;
    }
    .filter input {
      width: 100%;
    }
  }
</style>
