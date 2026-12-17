<script lang="ts">
  import { untrack } from "svelte";
  import { albumDetailUrl, playableTracks } from "../lib/albumActions";
  import { isBusy } from "../lib/api";
  import { cached, cacheEpoch, invalidate } from "../lib/cache.svelte";
  import { downloads } from "../lib/downloads.svelte";
  import { longDuration, plural } from "../lib/format";
  import type { AlbumDetail, AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute, type AlbumSource } from "../lib/routes";
  import { downloadRelease } from "../lib/trackActions";
  import AlbumNotice from "../components/AlbumNotice.svelte";
  import CollectionActions from "../components/CollectionActions.svelte";
  import Icon from "../components/Icon.svelte";
  import LoadError from "../components/LoadError.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import SkeletonRow from "../components/SkeletonRow.svelte";
  import RelatedShelves from "../components/RelatedShelves.svelte";
  import TrackList from "../components/TrackList.svelte";

  let { id, source }: { id: string; source: AlbumSource } = $props();

  let album = $state<AlbumDetail | null>(null);
  let failed = $state<{ busy: boolean } | null>(null);
  let related = $state<{ artists: ArtistItem[]; albums: AlbumItem[]; tracks: TrackItem[] } | null>(null);
  let shownFor = "";

  $effect(() => {
    cacheEpoch();
    const key = `${source}:${id}`;
    const fresh = key !== shownFor;
    shownFor = key;
    if (fresh) album = null;
    failed = null;
    let stale = false;
    let settled = false;
    // The owned songs need no MusicBrainz, so they show while the full tracklist loads.
    const quick =
      source === "release-group" || !fresh
        ? null
        : cached<AlbumDetail>(albumDetailUrl(id, source, true)).catch(() => null);
    quick?.then((data) => {
      if (data && !stale && !settled) album = data;
    });
    cached<AlbumDetail>(albumDetailUrl(id, source)).then(
      (data) => {
        settled = true;
        if (!stale) album = data;
      },
      async (err) => {
        const owned = await quick;
        if (stale) return;
        settled = true;
        if (owned) album = { ...owned, incompleteReason: "busy" };
        else if (!untrack(() => album)) failed = { busy: isBusy(err) };
      },
    );
    return () => (stale = true);
  });

  const retry = () => invalidate(albumDetailUrl(id, source));

  const tracks = $derived(album?.tracks ?? []);
  const extras = $derived(album?.extraTracks ?? []);
  const playable = $derived(playableTracks(tracks));
  const owned = $derived(
    tracks.filter((t) => downloads.stateOf(t).availability === "owned").length,
  );
  const seconds = $derived(tracks.reduce((sum, t) => sum + (t.durationSec ?? 0), 0));
  const shuffle = () =>
    playback.playTracks(playable, Math.floor(Math.random() * playable.length), { shuffle: true });

  $effect(() => {
    id;
    source;
    related = null;
    let stale = false;
    const url =
      source === "release-group"
        ? `/api/releases/${encodeURIComponent(id)}/related`
        : `/api/library/albums/${encodeURIComponent(id)}/related`;
    cached<NonNullable<typeof related>>(url).then(
      (d) => { if (!stale) related = d; },
      () => { if (!stale) related = { artists: [], albums: [], tracks: [] }; },
    );
    return () => (stale = true);
  });
</script>

<section data-testid="album-page">
  {#if failed?.busy}
    <LoadError what="this album" onRetry={retry} />
  {:else if failed}
    <div class="empty-state"><h2>Album not found</h2><p>It is not in the catalog or your library.</p></div>
  {:else if !album}
    <div class="skeleton head"></div>
    {#each { length: 6 } as _}<SkeletonRow />{/each}
  {:else}
    <PageHeader kind="Album" title={album.title} imageUrl={album.coverUrl}>
      {#snippet meta()}
        {#if album!.artistMbid}
          <a class="link artist" href={formatRoute({ name: "artist", id: album!.artistMbid })}
            >{album!.artistName}</a
          >
        {:else}
          <span class="artist">{album!.artistName}</span>
        {/if}
        {#if album!.year}· {album!.year}{/if}
        · {plural(tracks.length, "song")}
        {#if seconds}· {longDuration(seconds)}{/if}
        {#if owned < tracks.length}
          <span data-testid="album-owned">· {owned} of {tracks.length} in library</span>
        {/if}
      {/snippet}
      {#snippet actions()}
        <button
          type="button"
          class="btn btn-primary"
          data-testid="album-play"
          onclick={() => playback.playTracks(playable)}
        >
          <Icon name="play" size={20} /> Play
        </button>
        <button type="button" class="btn btn-ghost" data-testid="album-shuffle" onclick={shuffle}>
          <Icon name="shuffle" size={20} /> Shuffle
        </button>
        {#if owned < tracks.length && album!.releaseMbid}
          <button
            type="button"
            class="btn btn-ghost"
            data-testid="download-album"
            onclick={() => downloadRelease(album!.releaseMbid!)}
          >
            <Icon name="download" size={20} /> Download missing
          </button>
        {/if}
        <CollectionActions load={() => [...playable, ...extras]} loadForPlaylist={() => [...tracks, ...extras]} />
      {/snippet}
    </PageHeader>
    {#if !album.complete}
      <AlbumNotice reason={album.incompleteReason} onRetry={retry} />
    {/if}
    <div data-testid="album-tracks">
      <TrackList {tracks} label="Songs on {album.title}" numbered ownedQueue />
    </div>
    {#if extras.length}
      <h2 class="section-title extras">Also in your library</h2>
      <div data-testid="album-extras">
        <TrackList tracks={extras} label="Other songs filed under {album.title}" />
      </div>
    {/if}
    {#if related}
      <RelatedShelves artists={related.artists} albums={related.albums} tracks={related.tracks} />
    {/if}
  {/if}
</section>

<style>
  .head {
    height: 224px;
    margin: var(--space-3) 0 var(--space-5);
  }
  .extras {
    margin-top: var(--space-6);
  }
  .artist {
    color: var(--ink);
    font-weight: 500;
  }
</style>
