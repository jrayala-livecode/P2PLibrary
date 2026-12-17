<script lang="ts">
  import { isBusy } from "../lib/api";
  import { cached, cacheEpoch } from "../lib/cache.svelte";
  import type { AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute } from "../lib/routes";
  import { downloadTrack } from "../lib/trackActions";
  import CollectionActions from "../components/CollectionActions.svelte";
  import Icon from "../components/Icon.svelte";
  import LoadError from "../components/LoadError.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import RelatedShelves from "../components/RelatedShelves.svelte";
  import SkeletonRow from "../components/SkeletonRow.svelte";

  type SongDetail = {
    track: TrackItem;
    artists: ArtistItem[];
    albums: AlbumItem[];
    tracks: TrackItem[];
  };

  let { id }: { id: string } = $props();

  let data = $state<SongDetail | null>(null);
  let failed = $state<{ busy: boolean } | null>(null);
  let attempt = $state(0);

  $effect(() => {
    cacheEpoch();
    attempt;
    failed = null;
    data = null;
    let stale = false;
    cached<SongDetail>(`/api/recordings/${encodeURIComponent(id)}`).then(
      (d) => {
        if (!stale) data = d;
      },
      (err) => {
        if (!stale) failed = { busy: isBusy(err) };
      },
    );
    return () => (stale = true);
  });

  const track = $derived(data?.track);
</script>

<section data-testid="song-page">
  {#if failed?.busy}
    <LoadError what="this song" onRetry={() => (attempt += 1)} />
  {:else if failed}
    <div class="empty-state"><h2>Song not found</h2></div>
  {:else if !track}
    <div class="skeleton head"></div>
    {#each { length: 4 } as _}<SkeletonRow />{/each}
  {:else}
    <PageHeader kind="Song" title={track.title} imageUrl={track.coverUrl}>
      {#snippet meta()}
        {#if track!.artistMbid}
          <a class="link" href={formatRoute({ name: "artist", id: track!.artistMbid })}
            >{track!.artistName}</a
          >
        {:else}
          <span>{track!.artistName}</span>
        {/if}
        {#if track!.albumTitle && track!.releaseMbid}
          ·
          <a class="link" href={formatRoute({ name: "album", id: track!.releaseMbid, source: "release" })}
            >{track!.albumTitle}</a
          >
        {:else if track!.albumTitle}
          · {track!.albumTitle}
        {/if}
      {/snippet}
      {#snippet actions()}
        <button
          type="button"
          class="btn btn-primary"
          data-testid="song-play"
          onclick={() => playback.playTracks([track!])}
        >
          <Icon name="play" size={20} /> Play
        </button>
        {#if track!.availability === "missing"}
          <button
            type="button"
            class="btn btn-ghost"
            data-testid="song-download"
            onclick={() => downloadTrack(track!)}
          >
            <Icon name="download" size={20} /> Download
          </button>
        {/if}
        <CollectionActions load={() => [track!]} />
      {/snippet}
    </PageHeader>
    <RelatedShelves artists={data!.artists} albums={data!.albums} tracks={data!.tracks} />
  {/if}
</section>

<style>
  .head {
    height: 160px;
    margin: var(--space-3) 0;
  }
</style>
