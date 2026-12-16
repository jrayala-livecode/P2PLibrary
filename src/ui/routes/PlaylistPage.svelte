<script lang="ts">
  import { api } from "../lib/api";
  import { cached, cacheEpoch, invalidate } from "../lib/cache.svelte";
  import { allTracks } from "../lib/collectionActions";
  import { plural } from "../lib/format";
  import type { PlaylistSummary, TrackItem } from "../lib/items";
  import type { MenuItem } from "../lib/menu.svelte";
  import type { Page } from "../lib/pageLoader";
  import { sourceFor } from "../lib/pagedSource.svelte";
  import { playback } from "../lib/playback.svelte";
  import { router } from "../lib/router.svelte";
  import { toast } from "../lib/toast.svelte";
  import CollectionActions from "../components/CollectionActions.svelte";
  import Icon from "../components/Icon.svelte";
  import IconButton from "../components/IconButton.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import VirtualTrackList from "../components/VirtualTrackList.svelte";

  let { id }: { id: string } = $props();

  const base = $derived(`/api/playlists/${encodeURIComponent(id)}`);
  const source = $derived(sourceFor<TrackItem>(`${base}/tracks`));

  let playlist = $state<PlaylistSummary | null>(null);
  let missing = $state(false);
  let renaming = $state(false);
  let draft = $state("");

  $effect(() => {
    cacheEpoch();
    cached<PlaylistSummary>(base).then(
      (data) => (playlist = data),
      () => (missing = true),
    );
  });

  const changed = () => invalidate("/api/playlists", "/api/home");

  async function play(shuffle: boolean) {
    const page = await api<Page<TrackItem>>(`${base}/tracks?limit=200`);
    const start = shuffle ? Math.floor(Math.random() * page.items.length) : 0;
    playback.playTracks(page.items, start, { shuffle });
  }

  async function rename(e: Event) {
    e.preventDefault();
    if (!renaming) return;
    const name = draft.trim();
    renaming = false;
    if (!name || name === playlist?.name) return;
    await api(base, { method: "PATCH", body: JSON.stringify({ name }) });
    if (playlist) playlist = { ...playlist, name };
    changed();
  }

  async function move(from: number, to: number) {
    const track = source.get(from);
    if (!track) return;
    await api(`${base}/tracks/move`, {
      method: "PUT",
      body: JSON.stringify({ recordingMbid: track.recordingMbid, toIndex: to }),
    });
    changed();
  }

  async function remove(track: TrackItem) {
    await api(`${base}/tracks/${encodeURIComponent(track.recordingMbid)}`, { method: "DELETE" });
    toast(`Removed "${track.title}"`);
    changed();
  }

  async function destroy() {
    if (!confirm(`Delete playlist "${playlist?.name}"?`)) return;
    await api(base, { method: "DELETE" });
    changed();
    router.navigate({ name: "library", tab: "playlists", sort: "added", q: "" });
  }

  const rowMenu = (track: TrackItem, index: number): MenuItem[] => [
    ...(index > 0
      ? [{ label: "Move to top", icon: "playNext" as const, run: () => void move(index, 0) }]
      : []),
    {
      label: "Remove from playlist",
      icon: "delete",
      testid: "menu-remove",
      run: () => void remove(track),
    },
  ];
</script>

<section data-testid="playlist-page">
  {#if missing}
    <div class="empty-state"><h2>Playlist not found</h2></div>
  {:else}
    <PageHeader kind="Playlist" title={playlist?.name ?? ""} imageUrl={playlist?.coverUrl} icon="queue">
      {#snippet heading()}
        {#if renaming}
          <form onsubmit={rename}>
            <!-- svelte-ignore a11y_autofocus -->
            <input
              class="field rename"
              type="text"
              aria-label="Playlist name"
              data-testid="playlist-name-input"
              autofocus
              bind:value={draft}
              onblur={rename}
              onkeydown={(e) => e.key === "Escape" && (renaming = false)}
            />
          </form>
        {:else}
          <h1 class="name">
            <span data-testid="playlist-name">{playlist?.name ?? ""}</span>
            <IconButton
              icon="edit"
              label="Rename playlist"
              size={36}
              iconSize={20}
              data-testid="rename-playlist"
              onclick={() => {
                draft = playlist?.name ?? "";
                renaming = true;
              }}
            />
          </h1>
        {/if}
      {/snippet}
      {#snippet meta()}
        <span data-testid="playlist-count">{plural(source.total ?? 0, "song")}</span>
      {/snippet}
      {#snippet actions()}
        <button
          type="button"
          class="btn btn-primary"
          data-testid="playlist-play"
          disabled={!source.total}
          onclick={() => play(false)}
        >
          <Icon name="play" size={20} /> Play
        </button>
        <button type="button" class="btn btn-ghost" disabled={!source.total} onclick={() => play(true)}>
          <Icon name="shuffle" size={20} /> Shuffle
        </button>
        <CollectionActions load={() => allTracks(`${base}/tracks`)} disabled={!source.total} />
        <button type="button" class="btn btn-ghost" data-testid="delete-playlist" onclick={destroy}>
          <Icon name="delete" size={20} /> Delete
        </button>
      {/snippet}
    </PageHeader>

    <VirtualTrackList {source} label="Songs in this playlist" extraMenu={rowMenu} onMove={move}>
      {#snippet empty()}
        This playlist is empty. Use the menu on any song to add it here.
      {/snippet}
    </VirtualTrackList>
  {/if}
</section>

<style>
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: clamp(var(--fs-xl), 4vw, var(--fs-hero));
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .rename {
    width: min(100%, 480px);
    height: 48px;
    font-size: var(--fs-xl);
    font-weight: 700;
  }
</style>
