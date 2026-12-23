<script lang="ts">
  import type { IconName } from "../lib/icons";
  import { MODE_COLOR, type RadioMode } from "../lib/radio.svelte";
  import Icon from "./Icon.svelte";

  let {
    mode,
    onPick,
    onClose,
  }: { mode: RadioMode; onPick: (mode: RadioMode) => void; onClose: () => void } = $props();

  const choices: Array<{ id: RadioMode; label: string; icon: IconName }> = [
    { id: "exploratory", label: "Exploratory", icon: "spark" },
    { id: "basic", label: "Basic", icon: "balance" },
    { id: "conservative", label: "Conservative", icon: "anchor" },
  ];
</script>

<div class="scrim" data-testid="radio-mode-modal" role="presentation" onclick={onClose}>
  <div
    class="sheet"
    role="dialog"
    aria-modal="true"
    aria-label="Mode"
    tabindex="-1"
    onclick={(e) => e.stopPropagation()}
    onkeydown={(e) => e.key === "Escape" && onClose()}
  >
    {#each choices as choice (choice.id)}
      <button
        type="button"
        class="pick"
        class:on={choice.id === mode}
        style:--tone={MODE_COLOR[choice.id]}
        title={choice.label}
        aria-label={choice.label}
        data-testid="radio-mode-{choice.id}"
        onclick={() => onPick(choice.id)}
      >
        <Icon name={choice.icon} size={32} />
      </button>
    {/each}
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.62);
  }
  .sheet {
    display: flex;
    gap: 16px;
    padding: 22px;
    border-radius: 28px;
    background: #141414;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  }
  .pick {
    width: 88px;
    height: 88px;
    display: grid;
    place-items: center;
    border-radius: 24px;
    color: var(--tone);
    background: color-mix(in srgb, var(--tone) 18%, #1c1c1c);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tone) 45%, transparent);
  }
  .pick.on,
  .pick:hover {
    background: var(--tone);
    color: #111;
  }
</style>
