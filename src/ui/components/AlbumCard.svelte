<script lang="ts">
  import { albumHref, playAlbum } from "../lib/albumActions";
  import type { AlbumItem } from "../lib/items";
  import MediaCard from "./MediaCard.svelte";

  let { album, showArtist = true }: { album: AlbumItem; showArtist?: boolean } = $props();

  const subtitle = $derived(
    [album.primaryType, showArtist ? album.artistName : null, album.year]
      .filter(Boolean)
      .join(" · "),
  );
  /** Only catalog albums need the note; in the library everything is owned. */
  const badge = $derived(
    album.kind === "release-group" && album.ownedCount > 0 ? `${album.ownedCount} in library` : "",
  );
</script>

<MediaCard
  href={albumHref(album)}
  title={album.title}
  {subtitle}
  imageUrl={album.coverUrl}
  {badge}
  icon="album"
  testid="album-card"
  onPlay={() => playAlbum(album)}
/>
