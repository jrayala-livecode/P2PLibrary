<script lang="ts">
  import { api } from "../lib/api";

  let {
    query = "",
    kick = 0,
    onArtist,
    onPlay,
    onQuery,
  }: {
    query?: string;
    kick?: number;
    onArtist: (id: string) => void;
    onPlay: (t: {
      recordingMbid: string;
      title: string;
      artist: string;
    }) => void;
    onQuery?: (q: string) => void;
  } = $props();

  let q = $state("");
  let loading = $state(false);
  let artists = $state<Array<{ id: string; name: string }>>([]);
  let recordings = $state<
    Array<{ id: string; title: string; artist: string; lengthSec: number | null }>
  >([]);
  let searched = $state(false);
  let lastKick = $state(0);

  $effect(() => {
    q = query;
  });

  $effect(() => {
    if (kick > 0 && kick !== lastKick) {
      lastKick = kick;
      void search(query || q);
    }
  });

  async function search(next = q) {
    const term = next.trim();
    onQuery?.(term);
    if (!term) return;
    loading = true;
    searched = true;
    try {
      const res = await api<{
        artists: Array<{ id: string; name: string }>;
        recordings: Array<{
          id: string;
          title: string;
          artist: string;
          lengthSec: number | null;
        }>;
      }>(`/api/search?q=${encodeURIComponent(term)}`);
      artists = res.artists;
      recordings = res.recordings;
    } finally {
      loading = false;
    }
  }
</script>

<section data-testid="search-page" class="explore">
  <header class="hero">
    <h1>Explore</h1>
    <p class="lead">Find artists and tracks on MusicBrainz. Missing tracks download via Soulseek.</p>
  </header>

  <form
    class="mobile-search"
    onsubmit={(e) => {
      e.preventDefault();
      void search();
    }}
  >
    <input
      data-testid="search-input-mobile"
      type="search"
      placeholder="Search songs, albums, artists"
      bind:value={q}
    />
  </form>

  {#if loading}
    <p class="muted">Searching…</p>
  {:else if !searched}
    <div class="hint">
      <p class="muted">Try an artist or song title in the search bar.</p>
    </div>
  {:else}
    {#if artists.length}
      <section class="shelf">
        <h2>Artists</h2>
        <div class="artist-row">
          {#each artists as a}
            <button
              type="button"
              class="artist-card"
              data-testid="artist-result"
              onclick={() => onArtist(a.id)}
            >
              <div class="avatar">{a.name.slice(0, 1)}</div>
              <div class="name">{a.name}</div>
              <div class="muted">Artist</div>
            </button>
          {/each}
        </div>
      </section>
    {/if}

    {#if recordings.length}
      <section class="shelf">
        <h2>Songs</h2>
        <ul class="songs">
          {#each recordings as r}
            <li class="song">
              <div class="thumb" aria-hidden="true">{r.title.slice(0, 1)}</div>
              <div class="meta">
                <div class="title">{r.title}</div>
                <div class="muted">
                  {r.artist}{r.lengthSec != null ? ` · ${r.lengthSec}s` : ""}
                </div>
              </div>
              <button
                type="button"
                class="primary"
                data-testid="play-recording"
                onclick={() =>
                  onPlay({ recordingMbid: r.id, title: r.title, artist: r.artist })
                }
              >
                Play
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if !artists.length && !recordings.length}
      <p class="muted">No results.</p>
    {/if}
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
    max-width: 34rem;
  }

  .mobile-search {
    margin-bottom: var(--space-5);
  }

  .mobile-search input {
    background: var(--bg-rail);
    border-radius: var(--radius);
    padding: 0.85rem 1.25rem;
  }

  @media (min-width: 900px) {
    .mobile-search {
      display: none;
    }
  }

  .shelf {
    margin-bottom: var(--space-6);
  }

  h2 {
    margin: 0 0 var(--space-3);
    font-size: 1.15rem;
    font-weight: 600;
  }

  .artist-row {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 9.5rem;
    gap: var(--space-3);
    overflow-x: auto;
    padding-bottom: var(--space-2);
  }

  .artist-card {
    border: 0;
    background: transparent;
    text-align: center;
    padding: var(--space-2);
  }

  .avatar {
    width: 6.5rem;
    height: 6.5rem;
    margin: 0 auto var(--space-2);
    border-radius: 50%;
    background: linear-gradient(145deg, var(--accent-soft), var(--bg-rail));
    display: grid;
    place-items: center;
    font-size: 1.75rem;
    font-weight: 600;
    color: var(--accent);
  }

  .name {
    font-weight: 500;
  }

  .songs {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .song {
    display: grid;
    grid-template-columns: 3rem 1fr auto;
    gap: var(--space-3);
    align-items: center;
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--line);
  }

  .thumb {
    width: 3rem;
    height: 3rem;
    border-radius: var(--radius-sm);
    background: var(--bg-rail);
    display: grid;
    place-items: center;
    font-weight: 600;
    color: var(--accent);
  }

  .title {
    font-weight: 500;
  }

  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
