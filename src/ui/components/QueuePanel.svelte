<script lang="ts">
  import { pickPlaylistFor } from "../lib/collectionActions";
  import { playback } from "../lib/playback.svelte";
  import { queue } from "../lib/queue.svelte";
  import { ui } from "../lib/ui.svelte";
  import Art from "./Art.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  let dragFrom = $state<number | null>(null);
  let dragOver = $state<number | null>(null);

  function drop(to: number) {
    if (dragFrom != null && dragFrom !== to) queue.move(dragFrom, to);
    dragFrom = dragOver = null;
  }

  /** Keyboard alternative to dragging. */
  function onKey(e: KeyboardEvent, i: number) {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    queue.move(i, i + (e.key === "ArrowUp" ? -1 : 1));
  }
</script>

<aside class="panel" data-testid="queue-panel" aria-label="Queue">
  <header>
    <h2>Queue</h2>
    <IconButton
      icon="playlistAdd"
      label="Save queue as playlist"
      data-testid="queue-save"
      disabled={queue.items.length === 0}
      onclick={() => pickPlaylistFor(queue.items.map((item) => item.track))}
    />
    <button
      type="button"
      class="btn btn-ghost"
      data-testid="queue-clear"
      disabled={queue.index >= queue.items.length - 1}
      onclick={queue.clearUpcoming}>Clear</button
    >
    <IconButton icon="close" label="Close queue" onclick={() => (ui.queueOpen = false)} />
  </header>

  {#if queue.items.length === 0}
    <p class="empty">Nothing queued. Play a song to start one.</p>
  {:else}
    <ol>
      {#each queue.items as item, i (item.uid)}
        <li
          class:current={i === queue.index}
          class:played={i < queue.index}
          class:over={dragOver === i && dragFrom !== i}
          data-testid="queue-item"
          data-current={i === queue.index}
          draggable="true"
          ondragstart={() => (dragFrom = i)}
          ondragover={(e) => {
            e.preventDefault();
            dragOver = i;
          }}
          ondrop={() => drop(i)}
          ondragend={() => (dragFrom = dragOver = null)}
        >
          <span class="grip"><Icon name="drag" size={18} /></span>
          <button
            type="button"
            class="jump"
            title="Alt+Up or Alt+Down moves this song"
            aria-current={i === queue.index ? "true" : undefined}
            onclick={() => playback.playAt(i)}
            onkeydown={(e) => onKey(e, i)}
          >
            <Art url={item.track.coverUrl} label={item.track.albumTitle ?? item.track.title} size={40} />
            <span class="meta">
              <span class="title ellipsis">{item.track.title}</span>
              <span class="sub ellipsis">{item.track.artistName}</span>
            </span>
          </button>
          <IconButton
            icon="close"
            label="Remove {item.track.title} from queue"
            size={32}
            iconSize={18}
            data-testid="queue-remove"
            onclick={() => playback.removeAt(i)}
          />
        </li>
      {/each}
    </ol>
  {/if}
</aside>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    width: var(--queue-w);
    min-height: 0;
    background: var(--bg-rail);
    border-left: 1px solid var(--line);
    animation: slide var(--fade) ease-out;
  }
  @keyframes slide {
    from {
      transform: translateX(24px);
      opacity: 0;
    }
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--top-h);
    padding: 0 var(--space-2) 0 var(--space-3);
    flex-shrink: 0;
    border-bottom: 1px solid var(--line);
  }
  h2 {
    flex: 1;
  }
  .empty {
    padding: var(--space-4) var(--space-3);
    color: var(--muted);
  }
  ol {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: var(--space-2);
    list-style: none;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: var(--row-h);
    border-radius: var(--radius-sm);
  }
  li:hover,
  li.current {
    background: var(--bg-hover);
  }
  li.played {
    opacity: 0.6;
  }
  li.over {
    box-shadow: inset 0 2px 0 #fff;
  }
  .grip {
    color: var(--dim);
    cursor: grab;
    padding-left: var(--space-1);
  }
  .jump {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: 0 var(--space-1);
    height: 100%;
    text-align: left;
  }
  .meta {
    display: grid;
    min-width: 0;
  }
  .title {
    font-weight: 500;
  }
  .sub {
    color: var(--muted);
  }
  @media (max-width: 767px) {
    .panel {
      position: fixed;
      left: 0;
      right: 0;
      bottom: calc(var(--player-h) + var(--tabbar-h));
      z-index: 40;
      width: auto;
      height: 70dvh;
      border-left: 0;
      border-top: 1px solid var(--line);
      border-radius: 16px 16px 0 0;
      box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.7);
    }
    @keyframes slide {
      from {
        transform: translateY(40px);
        opacity: 0;
      }
    }
  }
</style>
