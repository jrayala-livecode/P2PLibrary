<script lang="ts">
  import { playback } from "../lib/playback.svelte";
  import { radio, startRadio } from "../lib/radio.svelte";
  import Art from "./Art.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  async function play() {
    const hint = playback.track
      ? {
          recordingMbid: playback.track.recordingMbid,
          artist: playback.track.artistName,
          title: playback.track.title,
        }
      : undefined;
    const items = await startRadio(hint);
    playback.playTracks(items, 0, { radio: true });
  }
</script>

<section class="radio" data-testid="radio-block" style:--tone={radio.color}>
  <div class="head">
    <IconButton
      icon="play"
      label="Play"
      filled
      data-testid="radio-play"
      onclick={() => void play()}
    />
  </div>
  <ol data-testid="radio-list">
    {#each radio.items as track, i (track.recordingMbid)}
      <li data-testid="radio-row" data-availability={track.availability}>
        <Art url={track.coverUrl} size={40} />
        <span class="title">{track.title}</span>
        <span class="artist">{track.artistName}</span>
        {#if i === radio.items.length - 1 && track.availability !== "owned"}
          <span class="mark" title="Downloading" aria-label="Downloading">
            <Icon name="download" size={18} />
          </span>
        {/if}
      </li>
    {/each}
  </ol>
</section>

<style>
  .radio {
    margin-bottom: var(--space-4);
    padding: 14px;
    border-radius: 20px;
    background: color-mix(in srgb, var(--tone) 12%, #101010);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tone) 40%, transparent);
  }
  .head {
    display: flex;
    justify-content: flex-end;
    margin-bottom: 8px;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: 40px 1fr auto auto;
    gap: 12px;
    align-items: center;
    min-height: 52px;
  }
  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .artist {
    color: var(--muted);
  }
  .mark {
    color: var(--tone);
  }
</style>
