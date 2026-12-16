<script lang="ts">
  import { player } from "../lib/player";

  let audio: HTMLAudioElement | null = $state(null);
  let playing = $state(false);

  $effect(() => {
    const state = $player;
    if (audio && state.streamUrl && state.status === "ready") {
      if (audio.src !== new URL(state.streamUrl, location.origin).href) {
        audio.src = state.streamUrl;
      }
      void audio.play().catch(() => {});
    }
  });

  function toggle() {
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  }
</script>

<footer class="bar" data-testid="player-bar">
  <div class="now">
    <div class="art" aria-hidden="true">
      {($player.title || "?").slice(0, 1)}
    </div>
    <div class="meta">
      {#if $player.recordingMbid}
        <div class="title">{$player.title || "Unknown"}</div>
        <div class="sub">{$player.artist}</div>
        <div class="status">{$player.status}</div>
      {:else}
        <div class="sub">Nothing playing</div>
      {/if}
      {#if $player.error}
        <div class="err">{$player.error}</div>
      {/if}
    </div>
  </div>

  <div class="controls">
    <button type="button" class="round" onclick={toggle} aria-label={playing ? "Pause" : "Play"}>
      {playing ? "Pause" : "Play"}
    </button>
    <audio
      bind:this={audio}
      data-testid="audio"
      src={$player.streamUrl ?? undefined}
      onplay={() => (playing = true)}
      onpause={() => (playing = false)}
      controls
    ></audio>
  </div>

  <div class="extra">
    <span class="muted">P2PLibrary</span>
  </div>
</footer>

<style>
  .bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    min-height: var(--player-h);
    display: grid;
    grid-template-columns: 1fr 1.4fr 1fr;
    align-items: center;
    gap: var(--space-3);
    padding: 0.55rem var(--space-4);
    background: color-mix(in srgb, #fff 82%, var(--bg));
    border-top: 1px solid var(--line);
    backdrop-filter: blur(12px);
  }

  .now {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }

  .art {
    width: 3rem;
    height: 3rem;
    border-radius: 4px;
    background: linear-gradient(145deg, var(--accent-soft), var(--bg-rail));
    display: grid;
    place-items: center;
    font-weight: 600;
    color: var(--accent);
    flex-shrink: 0;
  }

  .title {
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sub,
  .status,
  .muted,
  .err {
    font-size: var(--fs-sm);
    color: var(--muted);
  }

  .err {
    color: var(--danger);
  }

  .controls {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
  }

  .round {
    border-radius: var(--radius);
    border: 0;
    background: var(--ink);
    color: #fff;
    padding: 0.35rem 1.1rem;
    font-size: var(--fs-sm);
  }

  audio {
    width: min(28rem, 100%);
    height: 1.6rem;
  }

  .extra {
    justify-self: end;
  }

  @media (max-width: 800px) {
    .bar {
      grid-template-columns: 1fr;
      gap: var(--space-1);
      padding-bottom: 0.75rem;
    }

    .extra {
      display: none;
    }

    .controls {
      width: 100%;
    }

    audio {
      width: 100%;
    }
  }
</style>
