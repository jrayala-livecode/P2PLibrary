<script lang="ts">
  import { tick } from "svelte";
  import { closeMenu, menu, type MenuItem } from "../lib/menu.svelte";
  import Icon from "./Icon.svelte";

  const MARGIN = 8;
  let el = $state<HTMLElement | null>(null);
  let pos = $state({ left: 0, top: 0 });

  /** Keep the menu inside the viewport, opening leftwards and upwards when it must. */
  $effect(() => {
    const open = menu.open;
    if (!open || !el) return;
    const box = el.getBoundingClientRect();
    let left = open.anchor ? open.x - box.width : open.x;
    let top = open.y;
    if (top + box.height > innerHeight - MARGIN) top = Math.max(MARGIN, open.y - box.height);
    left = Math.max(MARGIN, Math.min(left, innerWidth - box.width - MARGIN));
    pos = { left, top };
    void tick().then(() => el?.querySelector<HTMLElement>("[role='menuitem']")?.focus());
  });

  function run(item: MenuItem) {
    closeMenu();
    item.run();
  }

  function onKey(e: KeyboardEvent) {
    if (!menu.open || !el) return;
    const items = [...el.querySelectorAll<HTMLElement>("[role='menuitem']")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") closeMenu();
    else if (e.key === "ArrowDown") items[(at + 1) % items.length]?.focus();
    else if (e.key === "ArrowUp") items[(at - 1 + items.length) % items.length]?.focus();
    else if (e.key === "Tab") closeMenu();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<svelte:window onkeydowncapture={onKey} onresize={() => closeMenu(false)} />

{#if menu.open}
  <div
    class="scrim"
    role="presentation"
    onpointerdown={() => closeMenu(false)}
    onwheel={() => closeMenu(false)}
    oncontextmenu={(e) => {
      e.preventDefault();
      closeMenu(false);
    }}
  ></div>
  <div
    class="menu"
    role="menu"
    data-testid="context-menu"
    bind:this={el}
    style:left="{pos.left}px"
    style:top="{pos.top}px"
  >
    {#each menu.open.items as item (item.label)}
      <button type="button" role="menuitem" data-testid={item.testid} onclick={() => run(item)}>
        {#if item.icon}<Icon name={item.icon} size={20} />{/if}
        <span>{item.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 70;
  }
  .menu {
    position: fixed;
    z-index: 71;
    min-width: 200px;
    padding: var(--space-2) 0;
    border-radius: var(--radius-sm);
    background: #282828;
    border: 1px solid var(--line);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
  }
  button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    height: 40px;
    padding: 0 var(--space-3);
    border-radius: 0;
    text-align: left;
    white-space: nowrap;
  }
  button:hover,
  button:focus-visible {
    background: var(--bg-hover);
    outline: none;
  }
</style>
