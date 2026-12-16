<script lang="ts">
  import { shuffleLibrary } from "../lib/albumActions";
  import { cached, cacheEpoch } from "../lib/cache.svelte";
  import { downloads } from "../lib/downloads.svelte";
  import { plural } from "../lib/format";
  import type { AlbumItem, PlaylistSummary, TrackItem } from "../lib/items";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute, type LibraryTab } from "../lib/routes";
  import AlbumCard from "../components/AlbumCard.svelte";
  import Icon from "../components/Icon.svelte";
  import MediaCard from "../components/MediaCard.svelte";
  import PlaylistCard from "../components/PlaylistCard.svelte";
  import ProgressRing from "../components/ProgressRing.svelte";
  import Shelf from "../components/Shelf.svelte";
  import TrackList from "../components/TrackList.svelte";

  type Home = {
    counts: { tracks: number; albums: number; artists: number };
    listenAgain: TrackItem[];
    recentAlbums: AlbumItem[];
    recentTracks: TrackItem[];
    playlists: PlaylistSummary[];
  };

  let home = $state<Home | null>(null);
  let failed = $state(false);

  $effect(() => {
    cacheEpoch();
    cached<Home>("/api/home").then(
      (data) => (home = data),
      () => (failed = true),
    );
  });

  const library = (tab: LibraryTab) => formatRoute({ name: "library", tab, sort: "added", q: "" });
  const active = $derived(downloads.active);
</script>

<section data-testid="home-page">
  {#if failed}
    <div class="empty-state"><h2>Could not load your library</h2><p>Is the server running?</p></div>
  {:else if !home}
    <div class="skeleton line"></div>
    <div class="skeleton block"></div>
  {:else if home.counts.tracks === 0 && active.length === 0}
    <div class="empty-state" data-testid="home-empty">
      <Icon name="library" size={56} />
      <h2>Your library is empty</h2>
      <p>Search for a song, album or artist and play it. It downloads once and stays here.</p>
      <a class="btn btn-primary" href={formatRoute({ name: "explore", q: "" })}>Explore music</a>
    </div>
  {:else}
    <div class="chips" data-testid="home-chips">
      <a class="chip" href={library("songs")}>{plural(home.counts.tracks, "song")}</a>
      <a class="chip" href={library("albums")}>{plural(home.counts.albums, "album")}</a>
      <a class="chip" href={library("artists")}>{plural(home.counts.artists, "artist")}</a>
      <a class="chip" href={library("playlists")}>Playlists</a>
      <button type="button" class="btn btn-primary" data-testid="shuffle-all" onclick={shuffleLibrary}>
        <Icon name="shuffle" size={20} /> Shuffle all
      </button>
    </div>

    {#if active.length}
      <section class="downloads" data-testid="home-downloads" aria-label="Downloading now">
        <h2>Downloading now</h2>
        <ul>
          {#each active as d (d.jobId)}
            <li>
              <ProgressRing
                value={d.status === "queued" ? null : d.progress}
                label="{Math.round(d.progress * 100)}%"
              />
              <span class="ellipsis"><strong>{d.title}</strong> · {d.artistName}</span>
              <span class="muted">{d.status}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if home.listenAgain.length}
      <Shelf title="Listen again" testid="shelf-listen-again">
        {#each home.listenAgain as track, i (track.recordingMbid)}
          <MediaCard
            href={track.releaseMbid
              ? formatRoute({ name: "album", id: track.releaseMbid, source: "release" })
              : library("songs")}
            title={track.title}
            subtitle={track.artistName}
            imageUrl={track.coverUrl}
            onPlay={() => playback.playTracks(home!.listenAgain, i)}
          />
        {/each}
      </Shelf>
    {/if}

    {#if home.recentAlbums.length}
      <Shelf title="Recently added" moreHref={library("albums")} testid="shelf-recent-albums">
        {#each home.recentAlbums as album (album.key)}<AlbumCard {album} />{/each}
      </Shelf>
    {/if}

    {#if home.playlists.length}
      <Shelf title="Your playlists" moreHref={library("playlists")} testid="shelf-playlists">
        {#each home.playlists as playlist (playlist.id)}<PlaylistCard {playlist} />{/each}
      </Shelf>
    {/if}

    {#if home.recentTracks.length}
      <section class="recent">
        <header>
          <h2>New songs</h2>
          <a class="btn btn-ghost" href={library("songs")}>More</a>
        </header>
        <TrackList tracks={home.recentTracks} label="New songs" showAlbum />
      </section>
    {/if}
  {/if}
</section>

<style>
  .line {
    width: 40%;
    height: 36px;
  }
  .block {
    height: 240px;
    margin-top: var(--space-5);
  }
  .chips {
    align-items: center;
  }
  .chips .btn {
    margin-left: auto;
  }
  .downloads,
  .recent {
    margin-top: var(--space-5);
  }
  .recent header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--space-2);
  }
  .recent .btn {
    height: 32px;
    font-size: var(--fs-sm);
  }
  ul {
    list-style: none;
    margin: var(--space-2) 0 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    height: 44px;
  }
  @media (max-width: 767px) {
    .chips .btn {
      margin-left: 0;
    }
  }
</style>
