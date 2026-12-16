<script lang="ts">
  import { downloads } from "../lib/downloads.svelte";
  import type { IconName } from "../lib/icons";
  import { router } from "../lib/router.svelte";
  import { formatRoute, sectionOf, type Route, type Section } from "../lib/routes";
  import { scrollToTop } from "../lib/scroll.svelte";
  import Icon from "./Icon.svelte";

  type Item = { section: Section; label: string; icon: IconName; testid: string; to: Route };

  const ITEMS: Item[] = [
    { section: "home", label: "Home", icon: "home", testid: "nav-home", to: { name: "home" } },
    {
      section: "explore",
      label: "Explore",
      icon: "explore",
      testid: "nav-search",
      to: { name: "explore", q: "" },
    },
    {
      section: "library",
      label: "Library",
      icon: "library",
      testid: "nav-library",
      to: { name: "library", tab: "playlists", sort: "added", q: "" },
    },
    {
      section: "downloads",
      label: "Downloads",
      icon: "download",
      testid: "nav-downloads",
      to: { name: "downloads" },
    },
    { section: "review", label: "Review", icon: "review", testid: "nav-review", to: { name: "review" } },
    {
      section: "settings",
      label: "Settings",
      icon: "settings",
      testid: "nav-settings",
      to: { name: "settings" },
    },
  ];

  const active = $derived(sectionOf(router.route));

  /** A search with a query is one level below the Explore root; the other sections have one level. */
  const atRoot = (route: Route, item: Item) =>
    route.name === item.to.name && !(route.name === "explore" && route.q);

  /** A second click on the section you are already at the root of scrolls it to the top. */
  function onClick(e: MouseEvent, item: Item) {
    if (!atRoot(router.route, item)) return;
    e.preventDefault();
    scrollToTop();
  }
</script>

<nav class="rail" aria-label="Primary">
  <a class="brand" href="/" aria-label="P2PLibrary home">
    <span class="logo"><Icon name="play" size={16} /></span>
    <span class="label">P2PLibrary</span>
  </a>
  {#each ITEMS as item (item.section)}
    <a
      class="item"
      class:active={active === item.section}
      href={formatRoute(item.to)}
      data-testid={item.testid}
      aria-current={active === item.section ? "page" : undefined}
      onclick={(e) => onClick(e, item)}
    >
      <span class="glyph">
        <Icon name={item.icon} />
        {#if item.section === "downloads" && downloads.active.length}
          <span class="badge" data-testid="nav-downloads-count">{downloads.active.length}</span>
        {/if}
      </span>
      <span class="label">{item.label}</span>
    </a>
  {/each}
</nav>

<style>
  .rail {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0 var(--space-2) var(--space-3);
    background: var(--bg-rail);
    border-right: 1px solid var(--line);
    overflow: hidden;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--top-h);
    padding: 0 var(--space-3);
    font-size: var(--fs-lg);
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .logo {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--accent);
    flex-shrink: 0;
  }
  .item {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    height: 48px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    color: var(--muted);
    font-weight: 500;
    transition: background var(--fade);
  }
  .glyph {
    position: relative;
    display: grid;
  }
  .badge {
    position: absolute;
    top: -6px;
    right: -10px;
    min-width: 16px;
    padding: 0 4px;
    border-radius: var(--radius);
    background: var(--accent);
    color: var(--ink);
    font-size: 10px;
    font-weight: 700;
    line-height: 16px;
    text-align: center;
  }
  .item:hover {
    background: var(--bg-hover);
    color: var(--ink);
  }
  .item.active {
    background: var(--bg-highlight);
    color: var(--ink);
  }
  .item[data-testid="nav-downloads"] {
    margin-top: var(--space-3);
  }

  @media (max-width: 1100px) {
    .rail {
      padding: 0 var(--space-1) var(--space-2);
    }
    .brand {
      justify-content: center;
      padding: 0;
    }
    .brand .label {
      display: none;
    }
    .item {
      flex-direction: column;
      justify-content: center;
      gap: 2px;
      height: 64px;
      padding: 0;
      font-size: 10px;
    }
  }

  @media (max-width: 767px) {
    .rail {
      flex-direction: row;
      align-items: stretch;
      padding: 0;
      border-right: 0;
      border-top: 1px solid var(--line);
    }
    .brand {
      display: none;
    }
    .item,
    .item[data-testid="nav-downloads"] {
      flex: 1;
      height: auto;
      margin: 0;
      border-radius: 0;
    }
    .item.active {
      background: transparent;
    }
  }
</style>
