<script lang="ts">
  import { api } from "../lib/api";
  import { failureText, statusText } from "../lib/downloadText";
  import { ago, plural } from "../lib/format";
  import type { DiskSpace, DownloadItem, MonitorDownloads } from "../lib/items";
  import { downloadTrack } from "../lib/trackActions";
  import DiskMeter from "../components/DiskMeter.svelte";
  import DownloadRow from "../components/DownloadRow.svelte";
  import Icon from "../components/Icon.svelte";
  import LoadError from "../components/LoadError.svelte";

  type Monitor = MonitorDownloads & { disk: DiskSpace | null; soulseekOk: boolean };

  const BUSY_MS = 1500;
  const IDLE_MS = 5000;

  let data = $state<Monitor | null>(null);
  let failed = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function load() {
    clearTimeout(timer);
    try {
      data = await api<Monitor>("/api/monitor");
      failed = false;
    } catch {
      failed = true;
    }
    timer = setTimeout(load, data?.active.length ? BUSY_MS : IDLE_MS);
  }

  $effect(() => {
    void load();
    return () => clearTimeout(timer);
  });

  const running = $derived(data?.active.filter((d) => d.status !== "queued") ?? []);
  const waiting = $derived(data?.active.filter((d) => d.status === "queued") ?? []);

  async function retry(item: DownloadItem) {
    await downloadTrack(item);
    await load();
  }

  async function cancel(item: DownloadItem) {
    await api(`/api/jobs/${item.jobId}/cancel`, { method: "POST" });
    await load();
  }
</script>

<section data-testid="downloads-page">
  <h1>Downloads</h1>
  {#if !data && failed}
    <LoadError busy={false} what="the downloads" onRetry={load} />
  {:else if data}
    <div class="tiles">
      <div class="tile" data-testid="downloads-now">
        <p class="label">Right now</p>
        <p class="big">
          {running.length ? `${plural(running.length, "song")} downloading` : "Nothing downloading"}
        </p>
        <p class="sub">{waiting.length ? `${plural(waiting.length, "song")} waiting` : "No songs waiting"}</p>
      </div>
      <DiskMeter disk={data.disk} />
      <div class="tile" data-testid="soulseek-status" data-ok={data.soulseekOk}>
        <p class="label">Soulseek</p>
        <p class="big"><span class="dot"></span>{data.soulseekOk ? "Connected" : "Not connected"}</p>
        <p class="sub">
          {data.soulseekOk ? "Ready to find songs." : "Downloads wait until the Soulseek app is back."}
        </p>
      </div>
    </div>

    <h2>In progress</h2>
    {#if data.active.length}
      <ul data-testid="downloads-active">
        {#each data.active as item (item.jobId)}
          <DownloadRow {item} note={statusText(item)}>
            {#snippet action()}
              <button type="button" class="btn btn-ghost" data-testid="download-cancel" onclick={() => cancel(item)}>
                Stop
              </button>
            {/snippet}
          </DownloadRow>
        {/each}
      </ul>
    {:else}
      <p class="none" data-testid="downloads-idle">
        Nothing is downloading. Songs you ask for will show up here.
      </p>
    {/if}

    {#if data.failed.length}
      <h2>Could not download</h2>
      <ul data-testid="downloads-failed">
        {#each data.failed as item (item.jobId)}
          <DownloadRow {item} note={failureText(item.error)} tone="bad">
            {#snippet action()}
              <button type="button" class="btn btn-ghost" data-testid="download-retry" onclick={() => retry(item)}>
                <Icon name="refresh" size={18} /> Try again
              </button>
            {/snippet}
          </DownloadRow>
        {/each}
      </ul>
    {/if}

    {#if data.finished.length}
      <h2>Finished today</h2>
      <ul data-testid="downloads-finished">
        {#each data.finished as item (item.jobId)}
          <DownloadRow {item} note="Added to your library · {ago(item.endedAt)}">
            {#snippet action()}<span class="done"><Icon name="check" size={20} /></span>{/snippet}
          </DownloadRow>
        {/each}
      </ul>
    {/if}
  {/if}
</section>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--space-3);
    margin: var(--space-3) 0 var(--space-4);
  }
  .tiles :global(.tile) {
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
  }
  .tiles :global(p) {
    margin: 0;
  }
  .tiles :global(.label),
  .tiles :global(.sub) {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  .tiles :global(.big) {
    margin: var(--space-1) 0;
    font-size: var(--fs-lg);
    font-weight: 700;
  }
  .dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: var(--space-2);
    border-radius: 50%;
    background: var(--danger);
  }
  [data-ok="true"] .dot {
    background: var(--ok);
  }
  h2 {
    margin: var(--space-4) 0 var(--space-2);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .none {
    color: var(--muted);
  }
  .done {
    color: var(--ok);
  }
</style>
