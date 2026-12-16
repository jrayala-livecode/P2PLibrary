<script lang="ts">
  import { player } from "../lib/player";

  let audio: HTMLAudioElement | null = $state(null);

  $effect(() => {
    const state = $player;
    if (audio && state.streamUrl && state.status === "ready") {
      if (audio.src !== new URL(state.streamUrl, location.origin).href) {
        audio.src = state.streamUrl;
      }
      void audio.play().catch(() => {});
    }
  });
</script>

<footer class="bar" data-testid="player-bar">
  <div class="meta">
    {#if $player.recordingMbid}
      <div class="title">{$player.title || "Unknown"}</div>
      <div class="sub">{$player.artist} · {$player.status}</div>
    {:else}
      <div class="sub">Nothing playing</div>
    {/if}
  </div>
  <audio bind:this={audio} controls data-testid="audio" src={$player.streamUrl ?? undefined}></audio>
  {#if $player.error}
    <div class="err">{$player.error}</div>
  {/if}
</footer>

<style>
  .bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    min-height: var(--player-h);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-4);
    background: color-mix(in srgb, var(--bg) 88%, white);
    border-top: 1px solid var(--line);
    backdrop-filter: blur(8px);
  }

  .meta {
    min-width: 12rem;
  }

  .title {
    font-weight: 500;
  }

  .sub,
  .err {
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .err {
    color: var(--danger);
  }

  audio {
    flex: 1;
    height: 2rem;
  }
</style>
