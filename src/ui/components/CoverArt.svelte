<script lang="ts">
  import type { Availability } from "../lib/types";

  let {
    url = null,
    label = "?",
    size = "md",
    round = false,
    availability = "owned",
  }: {
    url?: string | null;
    label?: string;
    size?: "sm" | "md" | "lg" | "xl";
    round?: boolean;
    availability?: Availability;
  } = $props();

  let failed = $state(false);
  const dim = $derived(
    availability === "missing" ||
      availability === "downloading" ||
      availability === "queued" ||
      availability === "failed",
  );
</script>

<div
  class="art size-{size}"
  class:round
  class:dim
  data-availability={availability}
  aria-hidden="true"
>
  {#if url && !failed}
    <img src={url} alt="" loading="lazy" onerror={() => (failed = true)} />
  {:else}
    <span>{(label || "?").slice(0, 1)}</span>
  {/if}
</div>

<style>
  .art {
    background: linear-gradient(145deg, #2a2a2a, #151515);
    display: grid;
    place-items: center;
    overflow: hidden;
    flex-shrink: 0;
    color: var(--muted);
    font-weight: 600;
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .round {
    border-radius: 50%;
  }
  .size-sm:not(.round) {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: var(--radius-sm);
  }
  .size-md:not(.round) {
    width: 3.25rem;
    height: 3.25rem;
    border-radius: var(--radius-sm);
  }
  .size-lg:not(.round) {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 8px;
  }
  .size-xl:not(.round) {
    width: 14rem;
    height: 14rem;
    border-radius: 8px;
  }
  .size-sm.round {
    width: 2.5rem;
    height: 2.5rem;
  }
  .size-md.round {
    width: 6.5rem;
    height: 6.5rem;
  }
  .size-lg.round {
    width: 10rem;
    height: 10rem;
  }
  .dim {
    opacity: 0.48;
    filter: grayscale(0.35);
  }
</style>
