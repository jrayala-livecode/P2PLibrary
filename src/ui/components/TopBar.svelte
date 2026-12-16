<script lang="ts">
  import { router } from "../lib/router.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  const DEBOUNCE_MS = 300;

  let value = $state("");
  let input: HTMLInputElement;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** The field mirrors the URL, except while the user is typing in it. */
  $effect(() => {
    const r = router.route;
    const q = r.name === "explore" || r.name === "search" ? r.q : "";
    if (document.activeElement !== input) value = q;
  });

  function commit() {
    clearTimeout(timer);
    const q = value.trim();
    const r = router.route;
    if (r.name === "explore") {
      if (r.q !== q) router.replace({ name: "explore", q });
    } else if (q) {
      router.navigate({ name: "explore", q });
    }
  }

  function onInput() {
    clearTimeout(timer);
    timer = setTimeout(commit, DEBOUNCE_MS);
  }

  function onSubmit(e: Event) {
    e.preventDefault();
    commit();
  }

  function onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    const typing = target.matches("input, textarea, select, [contenteditable]");
    if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      input.focus();
      input.select();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<header class="topbar">
  <div class="hist">
    <IconButton
      icon="back"
      label="Back"
      data-testid="nav-back"
      disabled={!router.canBack}
      onclick={router.back}
    />
    <IconButton
      icon="forward"
      label="Forward"
      data-testid="nav-forward"
      disabled={!router.canForward}
      onclick={router.forward}
    />
  </div>
  <form class="search" role="search" onsubmit={onSubmit}>
    <Icon name="search" size={22} />
    <input
      bind:this={input}
      bind:value
      oninput={onInput}
      data-testid="search-input"
      type="search"
      placeholder="Search songs, albums, artists"
      aria-label="Search songs, albums, artists"
      autocomplete="off"
    />
  </form>
  <div class="hist spacer" aria-hidden="true"></div>
</header>

<style>
  .topbar {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--top-h);
    flex-shrink: 0;
    padding: 0 var(--page-pad);
    border-bottom: 1px solid var(--line);
  }
  .hist {
    display: flex;
    gap: var(--space-1);
    width: 84px;
    flex-shrink: 0;
  }
  .search {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: 640px;
    height: 40px;
    margin: 0 auto;
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-highlight);
    border: 1px solid var(--line);
    color: var(--muted);
  }
  .search:focus-within {
    border-color: #fff;
    background: var(--bg);
  }
  .search input {
    flex: 1;
    min-width: 0;
    height: 100%;
    color: var(--ink);
    font-size: var(--fs-md);
  }
  .search input:focus-visible {
    outline: none;
  }
  @media (max-width: 767px) {
    .spacer {
      display: none;
    }
    .topbar {
      gap: var(--space-2);
    }
  }
</style>
