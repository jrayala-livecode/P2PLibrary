<script lang="ts">
  let { title, children }: { title: string; children: any } = $props();
</script>

<section class="shelf">
  <h2>{title}</h2>
  <div class="row">
    {@render children()}
  </div>
</section>

<style>
  .shelf {
    margin-bottom: var(--space-6);
  }
  h2 {
    margin: 0 0 var(--space-3);
    font-size: 1.35rem;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  .row {
    display: flex;
    gap: var(--space-3);
    overflow-x: auto;
    padding-bottom: var(--space-2);
    scroll-snap-type: x mandatory;
  }
  .row > :global(*) {
    scroll-snap-align: start;
    flex: 0 0 auto;
  }
</style>
