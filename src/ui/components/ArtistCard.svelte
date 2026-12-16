<script lang="ts">
  import { artistHref } from "../lib/albumActions";
  import { plural } from "../lib/format";
  import type { ArtistItem } from "../lib/items";
  import MediaCard from "./MediaCard.svelte";

  let { artist, testid = "artist-card" }: { artist: ArtistItem; testid?: string } = $props();

  const subtitle = $derived(
    artist.trackCount != null ? plural(artist.trackCount, "song") : (artist.disambiguation ?? "Artist"),
  );
</script>

<MediaCard
  href={artistHref(artist)}
  title={artist.name}
  {subtitle}
  imageUrl={artist.imageUrl}
  icon="person"
  round
  {testid}
/>
