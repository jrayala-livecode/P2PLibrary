<script lang="ts">
  import { dismissToast, toasts } from "../lib/toast.svelte";
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each toasts as t (t.id)}
    <button type="button" class="toast" class:error={t.kind === "error"} onclick={() => dismissToast(t.id)}>
      {t.text}
    </button>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    left: var(--space-4);
    bottom: calc(var(--player-h) + var(--tabbar-h) + var(--space-3));
    z-index: 60;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    pointer-events: none;
  }
  .toast {
    pointer-events: auto;
    max-width: min(360px, calc(100vw - 2 * var(--space-4)));
    padding: 12px var(--space-3);
    border-radius: var(--radius-sm);
    background: #f1f1f1;
    color: #0f0f0f;
    text-align: left;
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5);
    animation: rise var(--fade) ease-out;
  }
  .toast.error {
    background: #ffd6d6;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
</style>
