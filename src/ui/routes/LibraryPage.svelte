<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let {
    onPlay,
  }: {
    onPlay: (t: { recordingMbid: string; title: string; artist: string }) => void;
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
</script>

<section data-testid="library-page">
  <h1>Library</h1>
  <ul>
    {#each tracks as t}
      <li class="row">
        <div>
          <div>{t.title ?? "Untitled"}</div>
          <div class="muted">{t.artist} · {t.album}</div>
        </div>
        {#if t.recording_mbid}
          <button
            class="primary"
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
</section>

<style>
  h1 {
    font-size: var(--fs-lg);
    margin: 0 0 var(--space-5);
  }
  ul {
    list-style: none;
    padding: 0;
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
</style>
