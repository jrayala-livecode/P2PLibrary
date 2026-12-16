<script lang="ts">
  import type { Snippet } from "svelte";
  import type { IconName } from "../lib/icons";
  import Art from "./Art.svelte";

  let {
    kind,
    title,
    imageUrl = null,
    icon = "album",
    heading,
    meta,
    actions,
  }: {
    /** Small label above the title: "Album", "Playlist". */
    kind: string;
    title: string;
    imageUrl?: string | null;
    icon?: IconName;
    /** Replaces the plain title, e.g. with an inline rename field. */
    heading?: Snippet;
    meta?: Snippet;
    actions?: Snippet;
  } = $props();
</script>

<header class="head">
  <div class="art"><Art url={imageUrl} label={title} {icon} eager /></div>
  <div class="text">
    <p class="kind">{kind}</p>
    {#if heading}{@render heading()}{:else}<h1>{title}</h1>{/if}
    {#if meta}<p class="meta">{@render meta()}</p>{/if}
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
  </div>
</header>

<style>
  .head {
    display: flex;
    align-items: flex-end;
    gap: var(--space-5);
    margin: var(--space-3) 0 var(--space-5);
  }
  .art {
    width: 224px;
    flex-shrink: 0;
    box-shadow: 0 12px 48px rgba(0, 0, 0, 0.6);
  }
  .text {
    min-width: 0;
    display: grid;
    gap: var(--space-2);
  }
  .kind {
    color: var(--muted);
    font-weight: 500;
  }
  h1 {
    font-size: clamp(var(--fs-xl), 4vw, var(--fs-hero));
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .meta {
    color: var(--muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  @media (max-width: 767px) {
    .head {
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: var(--space-3);
    }
    .art {
      width: min(60vw, 240px);
    }
    .actions {
      justify-content: center;
    }
  }
</style>
