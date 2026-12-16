<script lang="ts">
  import { playback } from "../lib/playback.svelte";
  import { formatRoute } from "../lib/routes";
  import { ui } from "../lib/ui.svelte";
  import Art from "./Art.svelte";
  import IconButton from "./IconButton.svelte";

  const track = $derived(playback.track);
  let closeBtn = $state<HTMLElement>();

  $effect(() => {
    closeBtn?.querySelector("button")?.focus();
  });

  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") ui.nowPlayingOpen = false;
  }
</script>

<svelte:window onkeydown={onKey} />

{#if track}
  <div class="np" role="dialog" aria-label="Now playing" data-testid="now-playing">
    {#if track.coverUrl}
      <div class="backdrop" style:background-image="url({track.coverUrl})"></div>
    {/if}
    <div class="close" bind:this={closeBtn}>
      <IconButton
        icon="chevronDown"
        label="Close now playing"
        data-testid="close-now-playing"
        onclick={() => (ui.nowPlayingOpen = false)}
      />
    </div>
    <div class="body">
      <div class="art"><Art url={track.coverUrl} label={track.albumTitle ?? track.title} eager /></div>
      <h1 class="ellipsis">{track.title}</h1>
      <p class="sub">
        {#if track.artistMbid}
          <a
            class="link"
            href={formatRoute({ name: "artist", id: track.artistMbid })}
            onclick={() => (ui.nowPlayingOpen = false)}>{track.artistName}</a
          >
        {:else}
          {track.artistName}
        {/if}
        {#if track.albumTitle}· {track.albumTitle}{/if}
      </p>
    </div>
  </div>
{/if}

<style>
  .np {
    position: fixed;
    inset: 0 0 calc(var(--player-h) + var(--tabbar-h)) 0;
    z-index: 35;
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--bg);
    animation: up 200ms ease-out;
  }
  @keyframes up {
    from {
      transform: translateY(32px);
      opacity: 0;
    }
  }
  .backdrop {
    position: absolute;
    inset: -80px;
    background-size: cover;
    background-position: center;
    filter: blur(60px) brightness(0.35);
  }
  .close {
    position: absolute;
    top: var(--space-3);
    left: var(--space-3);
    z-index: 1;
  }
  .body {
    position: relative;
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    width: min(80vw, 62dvh, 520px);
    text-align: center;
  }
  .art {
    width: 100%;
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.6);
  }
  h1 {
    max-width: 100%;
  }
  .sub {
    color: #d0d0d0;
    font-size: var(--fs-md);
  }
</style>
