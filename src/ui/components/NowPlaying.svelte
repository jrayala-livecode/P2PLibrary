<script lang="ts">
  import { cached } from "../lib/cache.svelte";
  import type { AlbumItem, ArtistItem, TrackItem } from "../lib/items";
  import { playback } from "../lib/playback.svelte";
  import { formatRoute } from "../lib/routes";
  import { ui } from "../lib/ui.svelte";
  import Art from "./Art.svelte";
  import IconButton from "./IconButton.svelte";
  import RelatedShelves from "./RelatedShelves.svelte";

  const track = $derived(playback.track);
  let closeBtn = $state<HTMLElement>();
  let related = $state<{ artists: ArtistItem[]; albums: AlbumItem[]; tracks: TrackItem[] } | null>(
    null,
  );

  $effect(() => {
    closeBtn?.querySelector("button")?.focus();
  });

  $effect(() => {
    const id = track?.recordingMbid;
    related = null;
    if (!id) return;
    let stale = false;
    cached<NonNullable<typeof related>>(`/api/recordings/${encodeURIComponent(id)}/related`).then(
      (d) => {
        if (!stale) related = d;
      },
      () => {
        if (!stale) related = { artists: [], albums: [], tracks: [] };
      },
    );
    return () => (stale = true);
  });

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") ui.nowPlayingOpen = false;
  }
</script>

<svelte:window onkeydown={onKey} />

{#if track}
  <div class="np" role="dialog" aria-label="Now playing" data-testid="now-playing">
    {#if track.coverUrl}
      <div class="backdrop" style:background-image="url({track.coverUrl})"></div>
    {/if}
    <div class="close" bind:this={closeBtn}>
      <IconButton
        icon="chevronDown"
        label="Close now playing"
        data-testid="close-now-playing"
        onclick={() => (ui.nowPlayingOpen = false)}
      />
    </div>
    <div class="body">
      <div class="art"><Art url={track.coverUrl} label={track.albumTitle ?? track.title} eager /></div>
      <h1 class="ellipsis">
        <a
          class="link title"
          href={formatRoute({ name: "song", id: track.recordingMbid })}
          data-testid="now-playing-song"
          onclick={() => (ui.nowPlayingOpen = false)}>{track.title}</a
        >
      </h1>
      <p class="sub">
        {#if track.artistMbid}
          <a
            class="link"
            href={formatRoute({ name: "artist", id: track.artistMbid })}
            onclick={() => (ui.nowPlayingOpen = false)}>{track.artistName}</a
          >
        {:else}
          {track.artistName}
        {/if}
        {#if track.albumTitle}· {track.albumTitle}{/if}
      </p>
      {#if related && (related.artists.length || related.albums.length || related.tracks.length)}
        <div class="more" data-testid="now-playing-related">
          <RelatedShelves
            artists={related.artists}
            albums={related.albums}
            tracks={related.tracks}
            artistTitle="More like this"
            compact
          />
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .np {
    position: fixed;
    inset: 0 0 calc(var(--player-h) + var(--tabbar-h)) 0;
    z-index: 35;
    display: grid;
    place-items: center;
    overflow: auto;
    background: var(--bg);
    animation: up 200ms ease-out;
  }
  @keyframes up {
    from {
      transform: translateY(32px);
      opacity: 0;
    }
  }
  .backdrop {
    position: absolute;
    inset: -80px;
    background-size: cover;
    background-position: center;
    filter: blur(60px) brightness(0.35);
  }
  .close {
    position: absolute;
    top: var(--space-3);
    left: var(--space-3);
    z-index: 1;
  }
  .body {
    position: relative;
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    width: min(90vw, 640px);
    padding: var(--space-5) 0;
    text-align: center;
  }
  .art {
    width: min(80vw, 62dvh, 420px);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.6);
  }
  h1 {
    max-width: 100%;
  }
  .title {
    color: inherit;
  }
  .sub {
    color: #d0d0d0;
    font-size: var(--fs-md);
  }
  .more {
    width: 100%;
    text-align: left;
    margin-top: var(--space-4);
  }
</style>
