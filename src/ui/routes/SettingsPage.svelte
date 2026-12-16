<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "../lib/api";

  let formats = $state<string[]>([]);
  let available = $state<string[]>([]);
  let minBitrate = $state(192);
  let libraryPath = $state("");
  let slskdUrl = $state("");
  let reminder = $state("");
  let saved = $state(false);

  onMount(async () => {
    const s = await api<{
      formats: string[];
      availableFormats: string[];
      minBitrate: number;
      libraryPath: string;
      slskdUrl: string;
      shareReminder: string;
    }>("/api/settings");
    formats = s.formats;
    available = s.availableFormats;
    minBitrate = s.minBitrate;
    libraryPath = s.libraryPath;
    slskdUrl = s.slskdUrl;
    reminder = s.shareReminder;
  });

  function toggle(fmt: string) {
    if (formats.includes(fmt)) formats = formats.filter((f) => f !== fmt);
    else formats = [...formats, fmt];
  }

  function move(fmt: string, dir: -1 | 1) {
    const i = formats.indexOf(fmt);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= formats.length) return;
    const next = [...formats];
    [next[i], next[j]] = [next[j], next[i]];
    formats = next;
  }

  async function save() {
    await api("/api/settings", {
      method: "PUT",
      body: JSON.stringify({ formats, minBitrate }),
    });
    saved = true;
  }
</script>

<section data-testid="settings-page">
  <h1>Settings</h1>
  <p class="muted">{reminder}</p>

  <h2>Formats (order = preference)</h2>
  <ul>
    {#each formats as fmt}
      <li class="row">
        <span>{fmt}</span>
        <span>
          <button onclick={() => move(fmt, -1)}>Up</button>
          <button onclick={() => move(fmt, 1)}>Down</button>
          <button onclick={() => toggle(fmt)}>Remove</button>
        </span>
      </li>
    {/each}
  </ul>
  <div class="add">
    {#each available.filter((a) => !formats.includes(a)) as fmt}
      <button onclick={() => toggle(fmt)}>+ {fmt}</button>
    {/each}
  </div>

  <h2>Minimum bitrate (lossy)</h2>
  <input data-testid="min-bitrate" type="number" bind:value={minBitrate} min="64" step="32" />

  <h2>Paths</h2>
  <p class="muted">Library: {libraryPath}</p>
  <p class="muted">slskd: {slskdUrl}</p>

  <button class="primary" data-testid="save-settings" onclick={save}>Save</button>
  {#if saved}<span class="muted"> Saved</span>{/if}
</section>

<style>
  h1 {
    font-size: var(--fs-lg);
    margin: 0 0 var(--space-3);
  }
  h2 {
    margin: var(--space-5) 0 var(--space-3);
    font-size: var(--fs);
    font-weight: 500;
    color: var(--muted);
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    padding: var(--space-2) 0;
  }
  .row {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .add {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .muted {
    color: var(--muted);
    font-size: var(--fs-sm);
  }
</style>
