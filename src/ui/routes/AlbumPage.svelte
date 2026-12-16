<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let {
    id,
    onBack,
    onPlay,
  }: {
    id: string;
    onBack: () => void;
    onPlay: (t: {
      recordingMbid: string;
      releaseMbid?: string;
      title: string;
      artist: string;
    }) => void;
  } = $props();

  let title = $state("");
  let artist = $state("");
  let tracks = $state<
    Array<{ recordingMbid: string; title: string; lengthSec: number | null; owned: boolean }>
  >([]);

  onMount(async () => {
    // release groups aren't releases — try release endpoint; if used with RG id may fail
    try {
      const release = await api<{
        title: string;
        artist: string;
        tracks: Array<{
          recordingMbid: string;
          title: string;
          lengthSec: number | null;
          owned: boolean;
        }>;
      }>(`/api/releases/${id}`);
      title = release.title;
      artist = release.artist;
      tracks = release.tracks;
    } catch {
      title = "Release unavailable";
    }
  });
</script>

<section data-testid="album-page">
  <button onclick={onBack}>Back</button>
  <h1>{title}</h1>
  <p class="muted">{artist}</p>
  <ul>
    {#each tracks as t}
      <li class="row">
        <div>
          <div>{t.title} {#if t.owned}<span class="owned">owned</span>{/if}</div>
          <div class="muted">{t.lengthSec != null ? `${t.lengthSec}s` : ""}</div>
        </div>
        <button
          class="primary"
          data-testid="album-play"
          onclick={() =>
            onPlay({
              recordingMbid: t.recordingMbid,
              releaseMbid: id,
              title: t.title,
              artist,
            })
          }
        >
          Play
        </button>
      </li>
    {/each}
  </ul>
</section>

<style>
  h1 {
    margin: var(--space-4) 0 var(--space-2);
    font-size: var(--fs-lg);
  }
  ul {
    list-style: none;
    padding: 0;
    margin-top: var(--space-5);
  }
  li {
    padding: var(--space-3) 0;
    border-bottom: 1px solid var(--line);
  }
  .row {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    align-items: center;
  }
  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .owned {
    color: var(--accent);
    font-size: var(--fs-sm);
    margin-left: var(--space-2);
  }
</style>
