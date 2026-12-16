<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let {
    onPlay,
    onExplore,
    onLibrary,
  }: {
    onPlay: (t: { recordingMbid: string; title: string; artist: string }) => void;
    onExplore: () => void;
    onLibrary: () => void;
  } = $props();

  let tracks = $state<
    Array<{
      recording_mbid: string | null;
      title: string | null;
      artist: string | null;
      album: string | null;
    }>
  >([]);

  onMount(async () => {
    tracks = await api("/api/library");
  });

  let quick = $derived(tracks.filter((t) => t.recording_mbid).slice(0, 8));
  let recent = $derived(tracks.slice(0, 12));
</script>

<section data-testid="home-page" class="home">
  <header class="hero">
    <h1>Home</h1>
    <p class="lead">Listen from your library, or explore to find what you don’t have yet.</p>
  </header>

  <div class="chips">
    <button type="button" class="chip" onclick={onExplore}>Explore</button>
    <button type="button" class="chip" onclick={onLibrary}>Your library</button>
  </div>

  {#if quick.length}
    <section class="shelf">
      <div class="shelf-head">
        <h2>Quick picks</h2>
      </div>
      <div class="grid">
        {#each quick as t}
          <button
            type="button"
            class="tile"
            data-testid="home-quick-play"
            onclick={() =>
              onPlay({
                recordingMbid: t.recording_mbid!,
                title: t.title ?? "",
                artist: t.artist ?? "",
              })
            }
          >
            <div class="art" aria-hidden="true">{(t.title ?? "?").slice(0, 1)}</div>
            <div class="tile-meta">
              <div class="tile-title">{t.title ?? "Untitled"}</div>
              <div class="muted">{t.artist}</div>
            </div>
          </button>
        {/each}
      </div>
    </section>
  {:else}
    <section class="shelf empty">
      <h2>Quick picks</h2>
      <p class="muted">Library empty or still scanning. Use Explore to search MusicBrainz.</p>
      <button type="button" class="primary" onclick={onExplore}>Start exploring</button>
    </section>
  {/if}

  {#if recent.length}
    <section class="shelf">
      <div class="shelf-head">
        <h2>Songs from your library</h2>
        <button type="button" class="text" onclick={onLibrary}>Show all</button>
      </div>
      <ul class="song-list">
        {#each recent as t, i}
          <li class="song">
            <span class="idx">{i + 1}</span>
            <div class="song-main">
              <div>{t.title ?? "Untitled"}</div>
              <div class="muted">{t.artist} · {t.album}</div>
            </div>
            {#if t.recording_mbid}
              <button
                type="button"
                class="play"
                onclick={() =>
                  onPlay({
                    recordingMbid: t.recording_mbid!,
                    title: t.title ?? "",
                    artist: t.artist ?? "",
                  })
                }
              >
                Play
              </button>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</section>

<style>
  .hero {
    margin-bottom: var(--space-4);
  }

  h1 {
    margin: 0;
    font-size: var(--fs-xl);
    font-weight: 600;
    letter-spacing: -0.03em;
  }

  .lead {
    margin: var(--space-2) 0 0;
    color: var(--muted);
    max-width: 36rem;
  }

  .chips {
    display: flex;
    gap: var(--space-2);
    margin-bottom: var(--space-5);
    flex-wrap: wrap;
  }

  .chip {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 0.45rem 1rem;
    background: var(--bg-elevated);
  }

  .shelf {
    margin-bottom: var(--space-6);
  }

  .shelf-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }

  h2 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 600;
  }

  .text {
    border: 0;
    color: var(--muted);
    padding: 0;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
    gap: var(--space-3);
  }

  .tile {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    text-align: left;
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
  }

  .tile:hover {
    background: color-mix(in srgb, var(--bg-rail) 70%, transparent);
  }

  .art {
    aspect-ratio: 1;
    border-radius: var(--radius-sm);
    background: linear-gradient(145deg, var(--accent-soft), var(--bg-rail));
    display: grid;
    place-items: center;
    font-size: 2rem;
    font-weight: 600;
    color: var(--accent);
  }

  .tile-title {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .song-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .song {
    display: grid;
    grid-template-columns: 2rem 1fr auto;
    gap: var(--space-3);
    align-items: center;
    padding: var(--space-2) var(--space-1);
    border-radius: var(--radius-sm);
  }

  .song:hover {
    background: color-mix(in srgb, var(--bg-rail) 65%, transparent);
  }

  .idx {
    color: var(--muted);
    font-size: var(--fs-sm);
    text-align: right;
  }

  .play {
    border: 0;
    color: var(--accent);
    font-weight: 500;
  }

  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .empty .primary {
    margin-top: var(--space-3);
  }
</style>
