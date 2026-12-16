<script lang="ts" generics="T">
  import type { Snippet } from "svelte";
  import { Virtualizer } from "virtua/svelte";
  import { isBusy } from "../lib/api";
  import type { PagedSource } from "../lib/pagedSource.svelte";
  import { pane } from "../lib/scroll.svelte";
  import { watchStartMargin } from "../lib/startMargin";
  import LoadError from "./LoadError.svelte";

  const GAP = 24;
  /** Room under the artwork for a two-line title and one line of detail. */
  const TEXT_PX = 72;

  let {
    source,
    card,
    label,
    minCard = 160,
    round = false,
    empty,
  }: {
    source: PagedSource<T>;
    card: Snippet<[item: T, index: number]>;
    label: string;
    /** Narrowest a card may get before a column is dropped. */
    minCard?: number;
    round?: boolean;
    empty?: Snippet;
  } = $props();

  let host = $state<HTMLElement>();
  let width = $state(0);
  let margin = $state(0);
  let list = $state<ReturnType<typeof Virtualizer>>();

  const total = $derived(source.total);
  const cols = $derived(Math.max(2, Math.floor((width + GAP) / (minCard + GAP))));
  const rows = $derived(Array.from({ length: Math.ceil((total ?? 0) / cols) }, (_, i) => i));
  /** Every row gets exactly this height, so the list never has to correct its scroll offset. */
  const rowPx = $derived(Math.ceil((width - GAP * (cols - 1)) / cols) + TEXT_PX + GAP);

  /** Scrolls the row holding item `index` to the top of the pane. */
  export function scrollToItem(index: number) {
    list?.scrollToIndex(Math.floor(index / cols), { align: "start" });
  }

  $effect(() => {
    if (!host || !pane.el) return;
    return watchStartMargin(host, pane.el, (px) => (margin = px));
  });
</script>

<div
  class="grid"
  role="list"
  aria-label={label}
  aria-busy={total == null}
  data-testid="card-grid"
  data-total={total ?? ""}
  bind:this={host}
  bind:clientWidth={width}
  style:--cols={cols}
  style:--gap="{GAP}px"
>
  {#if total == null && source.error}
    <div role="listitem">
      <LoadError busy={isBusy(source.error)} what="results" inline onRetry={() => source.retry()} />
    </div>
  {:else if total == null}
    <div class="row">
      {#each { length: cols * 2 } as _}
        <div class="ghost" aria-hidden="true"><span class="skeleton art" class:round></span></div>
      {/each}
    </div>
  {:else if total === 0}
    <div class="note" role="listitem">{@render empty?.()}</div>
  {:else if pane.el && width > 0}
    {#key cols}
      <Virtualizer
        bind:this={list}
        data={rows}
        getKey={(r) => r}
        scrollRef={pane.el}
        startMargin={margin}
        itemSize={rowPx}
        itemProps={() => ({ role: "presentation" })}
      >
        {#snippet children(r)}
          <div class="row" role="presentation" style:height="{rowPx}px">
            {#each { length: Math.min(cols, total - r * cols) } as _, c}
              {@const i = r * cols + c}
              {@const item = source.get(i)}
              <div class="cell" role="listitem">
                {#if item}
                  {@render card(item, i)}
                {:else}
                  <div class="ghost" aria-hidden="true">
                    <span class="skeleton art" class:round></span>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {/snippet}
      </Virtualizer>
    {/key}
  {/if}
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: var(--gap);
    padding-bottom: var(--gap);
    box-sizing: border-box;
  }
  .cell {
    min-width: 0;
  }
  .ghost {
    padding-bottom: 64px;
  }
  .art {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  .art.round {
    border-radius: 50%;
  }
  .note {
    padding: var(--space-5) 0;
    color: var(--muted);
  }
</style>
