# P2PLibrary

Self-hosted music discovery + player + library manager. Search MusicBrainz, play local tracks by MBID, otherwise download via **slskd** API, validate, then play.

## Simplicity

- One Node process, one Docker container
- Required config: `SLSKD_URL`, `SLSKD_API_KEY`, `LIBRARY_PATH`
- No user accounts (open on LAN `:8787`)

**Soulseek ban risk:** slskd must share your completed library folder.

## Quick start

```bash
cp example.env .env
# edit .env
npm install
npm run build
npm start
```

Dev:

```bash
npm run dev
```

## Tests

```bash
npm test
npm run test:e2e
npm run verify:done
```

## Stack

Hono · Svelte 5 · SQLite · music-metadata · chokidar · Vitest · Playwright
