<script lang="ts">
  import { plural } from "../lib/format";
  import type { PlaylistSummary } from "../lib/items";
  import { formatRoute } from "../lib/routes";
  import MediaCard from "./MediaCard.svelte";

  let { playlist }: { playlist: PlaylistSummary } = $props();
</script>

<MediaCard
  href={formatRoute({ name: "playlist", id: playlist.id })}
  title={playlist.name}
  subtitle={plural(playlist.trackCount, "song")}
  imageUrl={playlist.coverUrl}
  icon="queue"
  testid="playlist-card"
/>
