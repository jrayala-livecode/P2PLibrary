<script lang="ts">
  import { player } from "../lib/player";
  import CoverArt from "./CoverArt.svelte";

  let {
    onArtist,
  }: {
    onArtist?: (id: string) => void;
  } = $props();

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
    <CoverArt
      url={$player.coverUrl}
      label={$player.title || "?"}
      size="md"
      availability={$player.status === "ready" ? "owned" : "downloading"}
    />
    <div class="meta">
      {#if $player.recordingMbid}
        <div class="title">{$player.title || "Unknown"}</div>
        <div class="sub">
          {#if $player.artistMbid && onArtist}
            <button type="button" class="link" onclick={() => onArtist($player.artistMbid!)}
              >{$player.artist}</button
            >
          {:else}
            {$player.artist}
          {/if}
          · {$player.status}
        </div>
      {:else}
        <div class="sub">Nothing playing</div>
      {/if}
      {#if $player.error}
        <div class="err">{$player.error}</div>
      {/if}
    </div>
  </div>

  <div class="controls">
    <button type="button" class="round" onclick={toggle}>{playing ? "Pause" : "Play"}</button>
    <audio
      bind:this={audio}
      data-testid="audio"
      src={$player.streamUrl ?? undefined}
      onplay={() => (playing = true)}
      onpause={() => (playing = false)}
      controls
    ></audio>
  </div>

  <div class="extra"><span class="muted">P2PLibrary</span></div>
</footer>

<style>
  .bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    min-height: var(--player-h);
    display: grid;
    grid-template-columns: 1fr 1.3fr 1fr;
    align-items: center;
    gap: var(--space-3);
    padding: 0.5rem var(--space-4);
    background: #181818ee;
    border-top: 1px solid var(--line);
    backdrop-filter: blur(14px);
  }
  .now {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-width: 0;
  }
  .title {
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub,
  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .link {
    padding: 0;
    color: var(--muted);
  }
  .err {
    color: var(--danger);
    font-size: var(--fs-sm);
  }
  .controls {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.2rem;
  }
  .round {
    background: var(--ink);
    color: #111;
    border-radius: var(--radius);
    font-size: var(--fs-sm);
    padding: 0.3rem 1rem;
  }
  audio {
    width: min(28rem, 100%);
    height: 1.5rem;
  }
  .extra {
    justify-self: end;
  }
  @media (max-width: 800px) {
    .bar {
      grid-template-columns: 1fr;
    }
    .extra {
      display: none;
    }
  }
</style>
