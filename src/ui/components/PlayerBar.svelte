<script lang="ts">
  import { clock } from "../lib/format";
  import { playback } from "../lib/playback.svelte";
  import { queue } from "../lib/queue.svelte";
  import { formatRoute } from "../lib/routes";
  import { ui } from "../lib/ui.svelte";
  import Art from "./Art.svelte";
  import IconButton from "./IconButton.svelte";
  import ProgressRing from "./ProgressRing.svelte";
  import SeekBar from "./SeekBar.svelte";

  const WAITING: Record<string, string> = {
    resolving: "Loading",
    queued: "Queued for download",
    searching: "Searching peers",
    downloading: "Downloading",
    validating: "Checking file",
    failed: "Could not play",
  };

  const track = $derived(playback.track);
  const waiting = $derived(WAITING[playback.status]);
  const busy = $derived(waiting != null && playback.status !== "failed");
  const repeatLabel = $derived(
    queue.repeat === "off" ? "Repeat off" : queue.repeat === "all" ? "Repeat all" : "Repeat one",
  );

  function attach(el: HTMLAudioElement) {
    playback.attach(el);
  }
</script>

<footer class="bar" data-testid="player-bar" data-status={playback.status} aria-label="Player">
  <audio use:attach data-testid="audio" preload="auto"></audio>
  <SeekBar />

  <div class="transport">
    <IconButton
      icon="prev"
      label="Previous"
      data-testid="player-prev"
      disabled={!track}
      onclick={playback.prev}
    />
    <div class="toggle">
      {#if busy}
        <span class="busy"><ProgressRing size={44} label={waiting} /></span>
      {/if}
      <IconButton
        icon={playback.playing ? "pause" : "play"}
        label={playback.playing ? "Pause" : "Play"}
        size={44}
        iconSize={32}
        active
        data-testid="player-toggle"
        disabled={!track}
        onclick={playback.toggle}
      />
    </div>
    <IconButton
      icon="next"
      label="Next"
      data-testid="player-next"
      disabled={!queue.hasNext}
      onclick={playback.next}
    />
    <span class="time" data-testid="player-time">
      {clock(playback.position) || "0:00"} / {clock(playback.duration) || "0:00"}
    </span>
  </div>

  <div class="now">
    {#if track}
      <button
        type="button"
        class="art"
        aria-label="Open now playing"
        data-testid="open-now-playing"
        onclick={() => (ui.nowPlayingOpen = !ui.nowPlayingOpen)}
      >
        <Art url={track.coverUrl} label={track.albumTitle ?? track.title} size={40} eager />
      </button>
      <div class="meta">
        <a
          class="title ellipsis link"
          data-testid="player-title"
          href={formatRoute({ name: "song", id: track.recordingMbid })}>{track.title}</a
        >
        <div class="sub ellipsis">
          {#if waiting}
            <span class="status" class:failed={playback.status === "failed"}>{waiting}</span> ·
          {/if}
          {#if track.artistMbid}
            <a class="link" href={formatRoute({ name: "artist", id: track.artistMbid })}
              >{track.artistName}</a
            >
          {:else}
            {track.artistName}
          {/if}
          {#if track.albumTitle}<span class="album"> · {track.albumTitle}</span>{/if}
        </div>
      </div>
    {:else}
      <div class="sub">Nothing playing</div>
    {/if}
  </div>

  <div class="extra">
    <div class="volume">
      <IconButton
        icon={playback.muted || playback.volume === 0 ? "mute" : "volume"}
        label={playback.muted ? "Unmute" : "Mute"}
        data-testid="player-mute"
        onclick={playback.toggleMute}
      />
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        aria-label="Volume"
        data-testid="volume"
        value={playback.muted ? 0 : playback.volume}
        oninput={(e) => playback.setVolume(Number(e.currentTarget.value))}
      />
    </div>
    <IconButton
      icon={queue.repeat === "one" ? "repeatOne" : "repeat"}
      label={repeatLabel}
      active={queue.repeat !== "off"}
      aria-pressed={queue.repeat !== "off"}
      data-testid="player-repeat"
      data-repeat={queue.repeat}
      onclick={playback.cycleRepeat}
    />
    <IconButton
      icon="shuffle"
      label="Shuffle"
      active={queue.shuffle}
      aria-pressed={queue.shuffle}
      data-testid="player-shuffle"
      onclick={playback.toggleShuffle}
    />
    <span class="queue-btn">
      <IconButton
        icon="queue"
        label="Queue"
        active={ui.queueOpen}
        aria-pressed={ui.queueOpen}
        data-testid="queue-toggle"
        onclick={() => (ui.queueOpen = !ui.queueOpen)}
      />
    </span>
  </div>
</footer>

<style>
  .bar {
    position: relative;
    height: var(--player-h);
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    padding: 0 var(--space-3);
    background: var(--bg-raised);
  }
  audio {
    display: none;
  }
  .transport,
  .extra,
  .now,
  .volume {
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .transport {
    gap: var(--space-1);
  }
  .toggle {
    position: relative;
    display: grid;
  }
  .busy {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .time {
    margin-left: var(--space-2);
    color: var(--muted);
    font-size: var(--fs-xs);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .now {
    gap: var(--space-3);
    justify-content: center;
  }
  .art {
    padding: 0;
    flex-shrink: 0;
  }
  .meta {
    min-width: 0;
  }
  .title {
    font-weight: 500;
    font-size: var(--fs-md);
  }
  .sub {
    color: var(--muted);
  }
  .status.failed {
    color: var(--danger);
  }
  .extra {
    justify-content: flex-end;
    gap: var(--space-1);
  }
  .bar :global(.icon-btn.active:not(.filled)) {
    color: #fff;
  }
  .extra :global(.icon-btn[aria-pressed="true"]) {
    background: var(--bg-highlight);
  }
  input[type="range"] {
    width: 88px;
    accent-color: #fff;
  }
  @media (max-width: 1000px) {
    .volume input,
    .album {
      display: none;
    }
  }
  @media (max-width: 767px) {
    .bar {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-2);
      padding: 0 var(--space-2);
    }
    .now {
      grid-column: 1;
      grid-row: 1;
      justify-content: flex-start;
    }
    .transport {
      grid-column: 2;
      grid-row: 1;
    }
    .extra {
      display: contents;
    }
    .time,
    .volume,
    .extra :global([data-testid="player-repeat"]),
    .extra :global([data-testid="player-shuffle"]),
    .transport :global([data-testid="player-prev"]) {
      display: none;
    }
    .queue-btn {
      grid-column: 3;
      grid-row: 1;
    }
    .bar {
      grid-template-columns: minmax(0, 1fr) auto auto;
    }
  }
</style>
