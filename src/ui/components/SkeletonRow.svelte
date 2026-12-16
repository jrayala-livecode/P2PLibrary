<script lang="ts">
  /** Placeholder with the exact height of a track row, so loading never shifts the list. */
</script>

<div class="row" aria-hidden="true">
  <span class="skeleton art"></span>
  <span class="lines">
    <span class="skeleton a"></span>
    <span class="skeleton b"></span>
  </span>
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--row-h);
    padding: 0 var(--space-2);
    border-bottom: 1px solid var(--line);
  }
  .art {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
  }
  .lines {
    flex: 1;
    display: grid;
    gap: 6px;
  }
  .a {
    width: 38%;
    height: 12px;
  }
  .b {
    width: 22%;
    height: 10px;
  }
</style>
