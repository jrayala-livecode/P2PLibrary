<script lang="ts">
  import { isBusy } from "../lib/api";
  import { cached } from "../lib/cache.svelte";
  import type { AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import { artistHref } from "../lib/albumActions";
  import type { Page } from "../lib/pageLoader";
  import { clearSearches, recentSearches, rememberSearch } from "../lib/recentSearches";
  import { formatRoute, SEARCH_KINDS, type SearchKind } from "../lib/routes";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Art from "../components/Art.svelte";
  import ArtistCard from "../components/ArtistCard.svelte";
  import Icon from "../components/Icon.svelte";
  import LoadError from "../components/LoadError.svelte";
  import Shelf from "../components/Shelf.svelte";
  import SkeletonRow from "../components/SkeletonRow.svelte";
  import TrackList from "../components/TrackList.svelte";

  const SONG_ROWS = 4;

  let { q }: { q: string } = $props();

  let songs = $state<Page<TrackItem> | null>(null);
  let albums = $state<Page<AlbumItem> | null>(null);
  let artists = $state<Page<ArtistItem> | null>(null);
  /** Sections that failed, with whether MusicBrainz being busy was the reason. */
  let errors = $state<Partial<Record<SearchKind, { busy: boolean }>>>({});
  let attempt = $state(0);
  let recent = $state(recentSearches());
  let seed = $state<{
    youMightLike: ArtistItem[];
    somethingDifferent: ArtistItem | null;
    available: boolean;
  } | null>(null);

  $effect(() => {
    if (q.trim()) {
      seed = null;
      return;
    }
    let stale = false;
    cached<{
      youMightLike: ArtistItem[];
      somethingDifferent: ArtistItem | null;
      available: boolean;
    }>("/api/explore").then(
      (data) => {
        if (!stale) seed = data;
      },
      () => {
        if (!stale) seed = { youMightLike: [], somethingDifferent: null, available: false };
      },
    );
    return () => (stale = true);
  });

  $effect(() => {
    const term = q.trim();
    attempt;
    songs = albums = artists = null;
    errors = {};
    if (!term) return;
    let stale = false;
    const load = <T,>(kind: SearchKind, limit: number, set: (page: Page<T>) => void) =>
      cached<Page<T>>(`/api/search/${kind}?q=${encodeURIComponent(term)}&limit=${limit}`).then(
        (page) => {
          if (!stale) set(page);
        },
        (err) => {
          if (!stale) errors[kind] = { busy: isBusy(err) };
        },
      );
    void load<ArtistItem>("artists", 12, (p) => (artists = p));
    void load<TrackItem>("songs", SONG_ROWS + 1, (p) => {
      songs = p;
      rememberSearch(term);
    });
    void load<AlbumItem>("albums", 12, (p) => (albums = p));
    return () => (stale = true);
  });

  const retry = () => (attempt += 1);
  const failedKinds = $derived(Object.keys(errors) as SearchKind[]);
  const allFailed = $derived(failedKinds.length === SEARCH_KINDS.length);
  const anyBusy = $derived(failedKinds.some((kind) => errors[kind]?.busy));
  const all = (kind: SearchKind) => formatRoute({ name: "search", kind, q: q.trim() });
  const top = $derived(artists?.items[0] ?? null);
  const nothing = $derived(
    songs?.total === 0 && albums?.total === 0 && artists?.total === 0,
  );

  function forget() {
    clearSearches();
    recent = [];
  }
</script>

<section data-testid="search-page">
  {#if !q.trim()}
    <h1>Explore</h1>
    <p class="lead">
      Search the MusicBrainz catalog. Songs you do not own yet are greyed out; playing one
      downloads it.
    </p>
    {#if seed?.youMightLike.length}
      <Shelf title="You might like" testid="you-might-like">
        {#each seed.youMightLike as artist (artist.artistMbid ?? artist.name)}
          <ArtistCard {artist} />
        {/each}
      </Shelf>
    {/if}
    {#if seed?.somethingDifferent}
      <Shelf title="Something different" testid="something-different">
        <ArtistCard artist={seed.somethingDifferent} />
      </Shelf>
    {/if}
    {#if recent.length}
      <div class="recent">
        <h2>Recent searches</h2>
        <button type="button" class="btn btn-ghost" onclick={forget}>Clear</button>
      </div>
      <div class="chips" data-testid="recent-searches">
        {#each recent as term (term)}
          <a class="chip" href={formatRoute({ name: "explore", q: term })}>
            <Icon name="history" size={18} />&nbsp;{term}
          </a>
        {/each}
      </div>
    {/if}
  {:else if allFailed}
    <LoadError busy={anyBusy} what="search results" onRetry={retry} />
  {:else if nothing}
    <div class="empty-state" data-testid="no-results">
      <h2>No results for "{q.trim()}"</h2>
      <p>Check the spelling or try fewer words.</p>
    </div>
  {:else}
    {#if top}
      <section class="top">
        <h2>Top result</h2>
        <a class="top-card" href={artistHref(top)} data-testid="top-result">
          <Art url={top.imageUrl} label={top.name} icon="person" size={96} round eager />
          <span>
            <span class="name">{top.name}</span>
            <span class="muted">Artist{top.disambiguation ? ` · ${top.disambiguation}` : ""}</span>
          </span>
        </a>
      </section>
    {/if}

    <section class="block" data-testid="search-songs">
      <header>
        <h2>Songs</h2>
        {#if songs && songs.total > SONG_ROWS}
          <a class="btn btn-ghost" href={all("songs")} data-testid="show-all-songs">Show all</a>
        {/if}
      </header>
      {#if errors.songs}
        <LoadError busy={errors.songs.busy} what="songs" inline onRetry={retry} />
      {:else if !songs}
        {#each { length: SONG_ROWS } as _}<SkeletonRow />{/each}
      {:else if songs.items.length}
        <TrackList tracks={songs.items} limit={SONG_ROWS} label="Songs" showAlbum />
      {:else}
        <p class="muted">No songs found.</p>
      {/if}
    </section>

    {#each (["albums", "artists"] as const).filter((kind) => errors[kind]) as kind (kind)}
      <section class="block" data-testid="search-{kind}-error">
        <header><h2>{kind === "albums" ? "Albums" : "Artists"}</h2></header>
        <LoadError busy={errors[kind]!.busy} what={kind} inline onRetry={retry} />
      </section>
    {/each}

    {#if albums?.items.length}
      <Shelf
        title="Albums"
        moreHref={albums.total > albums.items.length ? all("albums") : undefined}
        testid="search-albums"
      >
        {#each albums.items as album (album.key)}<AlbumCard {album} />{/each}
      </Shelf>
    {/if}

    {#if artists?.items.length}
      <Shelf
        title="Artists"
        moreHref={artists.total > artists.items.length ? all("artists") : undefined}
        testid="search-artists"
      >
        {#each artists.items as artist (artist.artistMbid)}
          <ArtistCard {artist} testid="artist-result" />
        {/each}
      </Shelf>
    {/if}
  {/if}
</section>

<style>
  .lead {
    max-width: 60ch;
    margin: var(--space-2) 0 var(--space-5);
    color: var(--muted);
  }
  .recent,
  .block header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-2);
  }
  .recent .btn,
  .block .btn {
    height: 32px;
    font-size: var(--fs-sm);
  }
  .block {
    margin-top: var(--space-5);
  }
  .top-card {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    max-width: 480px;
    margin-top: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-highlight);
    transition: background var(--fade);
  }
  .top-card:hover {
    background: rgba(255, 255, 255, 0.16);
  }
  .top-card > span {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }
  .name {
    font-size: var(--fs-lg);
    font-weight: 700;
  }
</style>
