<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let {
    onPlay,
  }: {
    onPlay: (t: { recordingMbid: string; title: string; artist: string }) => void;
  } = $props();

  type Tab = "songs" | "albums" | "artists";

  let tab = $state<Tab>("songs");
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

  let albums = $derived(
    Object.values(
      tracks.reduce(
        (acc, t) => {
          const key = `${t.artist ?? ""}|||${t.album ?? ""}`;
          if (!acc[key]) acc[key] = { artist: t.artist, album: t.album, count: 0 };
          acc[key].count += 1;
          return acc;
        },
        {} as Record<string, { artist: string | null; album: string | null; count: number }>,
      ),
    ),
  );

  let artists = $derived(
    Object.values(
      tracks.reduce(
        (acc, t) => {
          const key = t.artist ?? "Unknown";
          if (!acc[key]) acc[key] = { artist: key, count: 0 };
          acc[key].count += 1;
          return acc;
        },
        {} as Record<string, { artist: string; count: number }>,
      ),
    ),
  );
</script>

<section data-testid="library-page" class="library">
  <header class="hero">
    <h1>Library</h1>
  </header>

  <div class="tabs" role="tablist">
    <button type="button" class:active={tab === "songs"} onclick={() => (tab = "songs")}>Songs</button>
    <button type="button" class:active={tab === "albums"} onclick={() => (tab = "albums")}>Albums</button>
    <button type="button" class:active={tab === "artists"} onclick={() => (tab = "artists")}>Artists</button>
  </div>

  {#if tab === "songs"}
    <ul class="list">
      {#each tracks as t}
        <li class="row">
          <div class="thumb">{(t.title ?? "?").slice(0, 1)}</div>
          <div>
            <div class="title">{t.title ?? "Untitled"}</div>
            <div class="muted">{t.artist} · {t.album}</div>
          </div>
          {#if t.recording_mbid}
            <button
              type="button"
              class="play"
              data-testid="library-play"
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
  {:else if tab === "albums"}
    <div class="grid">
      {#each albums as a}
        <div class="card">
          <div class="cover">{(a.album ?? "?").slice(0, 1)}</div>
          <div class="title">{a.album ?? "Unknown album"}</div>
          <div class="muted">{a.artist} · {a.count} songs</div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="grid artists">
      {#each artists as a}
        <div class="card center">
          <div class="avatar">{a.artist.slice(0, 1)}</div>
          <div class="title">{a.artist}</div>
          <div class="muted">{a.count} songs</div>
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  .hero h1 {
    margin: 0 0 var(--space-4);
    font-size: var(--fs-xl);
    font-weight: 600;
    letter-spacing: -0.03em;
  }

  .tabs {
    display: flex;
    gap: var(--space-2);
    margin-bottom: var(--space-5);
    flex-wrap: wrap;
  }

  .tabs button {
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: transparent;
    padding: 0.4rem 1rem;
    color: var(--muted);
  }

  .tabs button.active {
    background: var(--ink);
    border-color: var(--ink);
    color: #fff;
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .row {
    display: grid;
    grid-template-columns: 3rem 1fr auto;
    gap: var(--space-3);
    align-items: center;
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--line);
  }

  .thumb,
  .cover {
    width: 3rem;
    height: 3rem;
    border-radius: var(--radius-sm);
    background: var(--bg-rail);
    display: grid;
    place-items: center;
    font-weight: 600;
    color: var(--accent);
  }

  .cover {
    width: 100%;
    aspect-ratio: 1;
    height: auto;
    font-size: 2rem;
    margin-bottom: var(--space-2);
  }

  .play {
    border: 0;
    color: var(--accent);
    font-weight: 500;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
    gap: var(--space-4);
  }

  .card .title {
    font-weight: 500;
  }

  .center {
    text-align: center;
  }

  .avatar {
    width: 7rem;
    height: 7rem;
    margin: 0 auto var(--space-2);
    border-radius: 50%;
    background: linear-gradient(145deg, var(--accent-soft), var(--bg-rail));
    display: grid;
    place-items: center;
    font-size: 2rem;
    font-weight: 600;
    color: var(--accent);
  }

  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
