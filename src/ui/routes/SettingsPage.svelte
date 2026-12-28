<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";
  import { toast } from "../lib/toast.svelte";
  import IconButton from "../components/IconButton.svelte";

  type Settings = {
    formats: string[];
    availableFormats: string[];
    minBitrate: number;
    libraryPath: string;
    slskdUrl: string;
    shareReminder: string;
    desktop?: boolean;
  };

  type LastFmStatus = { enabled: boolean; canConnect: boolean; user: string | null };

  let settings = $state<Settings | null>(null);
  let formats = $state<string[]>([]);
  let minBitrate = $state(192);
  let saved = $state(false);
  let scanning = $state(false);
  let lastfm = $state<LastFmStatus | null>(null);
  let lastfmBusy = $state(false);
  let pendingToken = $state<string | null>(null);

  onMount(async () => {
    settings = await api<Settings>("/api/settings");
    formats = settings.formats;
    minBitrate = settings.minBitrate;
    lastfm = await api<LastFmStatus>("/api/lastfm/status");
  });

  async function connectLastFm() {
    lastfmBusy = true;
    try {
      const res = await api<{ token: string; url: string }>("/api/lastfm/connect", { method: "POST" });
      pendingToken = res.token;
      window.open(res.url, "_blank", "noopener");
    } catch {
      toast("Could not start Last.fm login", "error");
    }
    lastfmBusy = false;
  }

  async function finishLastFm() {
    if (!pendingToken) return;
    lastfmBusy = true;
    try {
      const res = await api<{ user: string }>("/api/lastfm/complete", {
        method: "POST",
        body: JSON.stringify({ token: pendingToken }),
      });
      pendingToken = null;
      lastfm = await api<LastFmStatus>("/api/lastfm/status");
      toast(`Connected as ${res.user}`);
    } catch {
      toast("Last.fm did not finish connecting. Authorise the app, then try again.", "error");
    }
    lastfmBusy = false;
  }

  async function disconnectLastFm() {
    await api("/api/lastfm/disconnect", { method: "POST" });
    lastfm = await api<LastFmStatus>("/api/lastfm/status");
    toast("Last.fm disconnected");
  }

  const unused = $derived((settings?.availableFormats ?? []).filter((f) => !formats.includes(f)));

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= formats.length) return;
    const next = [...formats];
    [next[i], next[j]] = [next[j], next[i]];
    formats = next;
    saved = false;
  }

  async function save() {
    await api("/api/settings", { method: "PUT", body: JSON.stringify({ formats, minBitrate }) });
    saved = true;
  }

  async function scan() {
    scanning = true;
    try {
      await api("/api/library/scan", { method: "POST" });
      toast("Library scan finished");
    } catch {
      toast("Library scan failed", "error");
    }
    scanning = false;
  }
</script>

<section data-testid="settings-page">
  <h1>Settings</h1>
  {#if settings}
    <p class="muted lead">{settings.shareReminder}</p>

    <h2>Format preference</h2>
    <p class="muted">Downloads try these in order, top first.</p>
    <ol>
      {#each formats as fmt, i (fmt)}
        <li>
          <span class="fmt">{fmt}</span>
          <IconButton icon="chevronDown" label="Move {fmt} down" size={32} disabled={i === formats.length - 1} onclick={() => move(i, 1)} />
          <span class="up"><IconButton icon="chevronDown" label="Move {fmt} up" size={32} disabled={i === 0} onclick={() => move(i, -1)} /></span>
          <IconButton icon="close" label="Remove {fmt}" size={32} iconSize={18} onclick={() => (formats = formats.filter((f) => f !== fmt))} />
        </li>
      {/each}
    </ol>
    {#if unused.length}
      <div class="chips">
        {#each unused as fmt (fmt)}
          <button type="button" class="chip" onclick={() => (formats = [...formats, fmt])}>+ {fmt}</button>
        {/each}
      </div>
    {/if}

    <h2><label for="min-bitrate">Minimum bitrate for lossy files (kbps)</label></h2>
    <input
      id="min-bitrate"
      class="field"
      data-testid="min-bitrate"
      type="number"
      min="64"
      step="32"
      bind:value={minBitrate}
    />

    <h2>Last.fm</h2>
    {#if !lastfm?.enabled}
      <p class="muted" data-testid="lastfm-missing">
        {#if settings.desktop}
          Add your Last.fm API key in <a href="/desktop/settings" target="_blank" data-testid="desktop-settings">desktop settings</a> to enable discovery and scrobbling.
        {:else}
          Add LASTFM_API_KEY to the server .env to enable discovery and scrobbling.
        {/if}
      </p>
    {:else if lastfm.user}
      <p data-testid="lastfm-user">Connected as <strong>{lastfm.user}</strong>. Plays are scrobbled after half the song or four minutes.</p>
      <button type="button" class="btn btn-ghost" data-testid="lastfm-disconnect" onclick={disconnectLastFm}>Disconnect</button>
    {:else if !lastfm.canConnect}
      <p class="muted" data-testid="lastfm-nosecret">Add LASTFM_API_SECRET to scrobble. Similar-artist API needs a Last.fm Pro key; without it the app uses MusicBrainz relations.</p>
    {:else if pendingToken}
      <p class="muted">Authorise P2PLibrary in the Last.fm tab, then continue here.</p>
      <button type="button" class="btn btn-primary" data-testid="lastfm-finish" disabled={lastfmBusy} onclick={finishLastFm}>I've authorised</button>
    {:else}
      <p class="muted">Scrobble what you play and power “You might like”.</p>
      <button type="button" class="btn btn-primary" data-testid="lastfm-connect" disabled={lastfmBusy} onclick={connectLastFm}>Connect Last.fm</button>
    {/if}

    <h2>Paths</h2>
    <dl>
      <dt>Library</dt>
      <dd>{settings.libraryPath}</dd>
      <dt>slskd</dt>
      <dd>{settings.slskdUrl}</dd>
    </dl>
    {#if settings.desktop}
      <p class="muted">Change the account, folders, and ports in <a href="/desktop/settings" target="_blank">desktop settings</a> (Ctrl+,).</p>
    {/if}

    <div class="actions">
      <button type="button" class="btn btn-primary" data-testid="save-settings" onclick={save}>Save</button>
      <button type="button" class="btn btn-ghost" disabled={scanning} onclick={scan}>
        {scanning ? "Scanning" : "Rescan library"}
      </button>
      {#if saved}<span class="ok" role="status">Saved</span>{/if}
    </div>
  {/if}
</section>

<style>
  section {
    max-width: 640px;
  }
  .lead {
    margin-top: var(--space-2);
  }
  h2 {
    margin: var(--space-5) 0 var(--space-2);
    font-size: var(--fs-md);
  }
  ol {
    list-style: none;
    margin: var(--space-2) 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 44px;
    border-bottom: 1px solid var(--line);
  }
  .fmt {
    flex: 1;
    font-weight: 500;
  }
  .up {
    display: grid;
    transform: rotate(180deg);
  }
  .field {
    width: 140px;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-1) var(--space-3);
    margin: 0;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-5);
  }
  .ok {
    color: var(--ok);
  }
</style>
