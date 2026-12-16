<script lang="ts">
  import { pickPlaylistFor, queueTracks } from "../lib/collectionActions";
  import type { TrackItem } from "../lib/items";
  import { toast } from "../lib/toast.svelte";
  import Icon from "./Icon.svelte";

  let {
    load,
    loadForPlaylist,
    disabled = false,
  }: {
    /** The songs of the album, artist or playlist the buttons act on. */
    load: () => TrackItem[] | Promise<TrackItem[]>;
    /** When a playlist should get more than the queue does, e.g. songs not downloaded yet. */
    loadForPlaylist?: () => TrackItem[] | Promise<TrackItem[]>;
    disabled?: boolean;
  } = $props();

  async function run(action: (tracks: TrackItem[]) => void, source = load) {
    try {
      const tracks = await source();
      if (tracks.length === 0) return toast("No songs here yet");
      action(tracks);
    } catch {
      toast("Could not load the songs", "error");
    }
  }
</script>

<button
  type="button"
  class="btn btn-ghost"
  data-testid="collection-add-queue"
  {disabled}
  onclick={() => run(queueTracks)}
>
  <Icon name="queue" size={20} /> Add to queue
</button>
<button
  type="button"
  class="btn btn-ghost"
  data-testid="collection-add-playlist"
  {disabled}
  onclick={() => run(pickPlaylistFor, loadForPlaylist ?? load)}
>
  <Icon name="playlistAdd" size={20} /> Add to playlist
</button>
