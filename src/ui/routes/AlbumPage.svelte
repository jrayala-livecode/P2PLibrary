<script lang="ts">
  import { albumDetailUrl } from "../lib/albumActions";
  import { isBusy } from "../lib/api";
  import { cached, cacheEpoch } from "../lib/cache.svelte";
  import { downloads } from "../lib/downloads.svelte";
  import { longDuration, plural } from "../lib/format";
  import type { AlbumDetail } from "../lib/items";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute, type AlbumSource } from "../lib/routes";
  import { downloadRelease } from "../lib/trackActions";
  import Icon from "../components/Icon.svelte";
  import LoadError from "../components/LoadError.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import SkeletonRow from "../components/SkeletonRow.svelte";
  import TrackList from "../components/TrackList.svelte";

  let { id, source }: { id: string; source: AlbumSource } = $props();

  let album = $state<AlbumDetail | null>(null);
  let failed = $state<{ busy: boolean } | null>(null);
  let attempt = $state(0);

  /** A release the catalog does not know may still exist as files in the library. */
  async function fetchAlbum(): Promise<AlbumDetail> {
    try {
      return await cached<AlbumDetail>(albumDetailUrl(id, source));
    } catch (err) {
      if (source !== "release") throw err;
      // When the library has nothing either, the first failure is the one worth reporting.
      return cached<AlbumDetail>(albumDetailUrl(id, "library")).catch(() => Promise.reject(err));
    }
  }

  $effect(() => {
    cacheEpoch();
    attempt;
    failed = null;
    let stale = false;
    fetchAlbum().then(
      (data) => {
        if (!stale) album = data;
      },
      (err) => {
        if (!stale) failed = { busy: isBusy(err) };
      },
    );
    return () => (stale = true);
  });

  const tracks = $derived(album?.tracks ?? []);
  const owned = $derived(
    tracks.filter((t) => downloads.stateOf(t).availability === "owned").length,
  );
  const seconds = $derived(tracks.reduce((sum, t) => sum + (t.durationSec ?? 0), 0));
  const shuffle = () =>
    playback.playTracks(tracks, Math.floor(Math.random() * tracks.length), { shuffle: true });
</script>

<section data-testid="album-page">
  {#if failed?.busy}
    <LoadError what="this album" onRetry={() => (attempt += 1)} />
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
          onclick={() => playback.playTracks(tracks)}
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
        {#if source === "library" && album!.releaseMbid}
          <a
            class="btn btn-ghost"
            href={formatRoute({ name: "album", id: album!.releaseMbid, source: "release" })}
            >Full album</a
          >
        {/if}
      {/snippet}
    </PageHeader>
    <TrackList {tracks} label="Songs on {album.title}" numbered />
  {/if}
</section>

<style>
  .head {
    height: 224px;
    margin: var(--space-3) 0 var(--space-5);
  }
  .artist {
    color: var(--ink);
    font-weight: 500;
  }
</style>
