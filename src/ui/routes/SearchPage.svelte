<script lang="ts">
  import { api } from "../lib/api";

  let {
    onArtist,
    onPlay,
  }: {
    onArtist: (id: string) => void;
    onPlay: (t: {
      recordingMbid: string;
      title: string;
      artist: string;
    }) => void;
  } = $props();

  let q = $state("");
  let loading = $state(false);
  let artists = $state<Array<{ id: string; name: string }>>([]);
  let recordings = $state<
    Array<{ id: string; title: string; artist: string; lengthSec: number | null }>
  >([]);

  async function search() {
    if (!q.trim()) return;
    loading = true;
    try {
      const res = await api<{
        artists: Array<{ id: string; name: string }>;
        recordings: Array<{
          id: string;
          title: string;
          artist: string;
          lengthSec: number | null;
        }>;
      }>(`/api/search?q=${encodeURIComponent(q.trim())}`);
      artists = res.artists;
      recordings = res.recordings;
    } finally {
      loading = false;
    }
  }
</script>

<section data-testid="search-page">
  <h1>Discover</h1>
  <p class="lead">Search MusicBrainz. Play starts local if you own it — otherwise Soulseek.</p>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      void search();
    }}
  >
    <input
      data-testid="search-input"
      type="search"
      placeholder="Artist or track"
      bind:value={q}
    />
  </form>

  {#if loading}
    <p class="muted">Searching…</p>
  {/if}

  {#if artists.length}
    <h2>Artists</h2>
    <ul>
      {#each artists as a}
        <li>
          <button class="link" data-testid="artist-result" onclick={() => onArtist(a.id)}>{a.name}</button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if recordings.length}
    <h2>Tracks</h2>
    <ul>
      {#each recordings as r}
        <li class="row">
          <div>
            <div>{r.title}</div>
            <div class="muted">{r.artist}{r.lengthSec != null ? ` · ${r.lengthSec}s` : ""}</div>
          </div>
          <button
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
  {/if}
</section>

<style>
  h1 {
    font-size: var(--fs-lg);
    font-weight: 600;
    margin: 0 0 var(--space-2);
    letter-spacing: -0.02em;
  }

  .lead {
    color: var(--muted);
    margin: 0 0 var(--space-5);
    max-width: 28rem;
  }

  h2 {
    margin: var(--space-5) 0 var(--space-3);
    font-size: var(--fs);
    font-weight: 500;
    color: var(--muted);
  }

  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  li {
    padding: var(--space-3) 0;
    border-bottom: 1px solid var(--line);
  }

  .row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
  }

  .link {
    border: 0;
    padding: 0;
    background: transparent;
  }

  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
