# P2PLibrary

**Self-hosted music discovery + player + library.** Search [MusicBrainz](https://musicbrainz.org), play files you already own by recording MBID, otherwise find them on **Soulseek via [slskd](https://github.com/slskd/slskd)**, validate, import, then play — all in one Node process on LAN `:8787`.

<p align="center">
  <img src="docs/images/home.png" alt="P2PLibrary Home — Listen again, recently added, active downloads" width="900" />
</p>

| | |
|---|---|
| **Player** | Dark YouTube Music–style web UI: Home, Explore, Library, queue, Now Playing, playlists, multi-select |
| **Catalog** | MusicBrainz search + artist/album/song pages; owned vs missing songs greyed on full album views |
| **Downloads** | slskd search → rank → download → validate → library; plain-language Downloads monitor |
| **Discovery** | Explore “You might like” / “Something different”; related shelves on artist, album, song, Now Playing (Last.fm similar when available, else MusicBrainz artist-rels) |
| **Scrobble** | Optional Last.fm Connect in Settings (API secret + session); now-playing + ≥50% or 4 min |
| **Stack** | Hono · Svelte 5 · SQLite · Vite · Vitest · Playwright · Docker |

> [!IMPORTANT]
> **Soulseek ban risk.** slskd must **share** your completed library folder. Leech-only clients get banned. Configure shares in slskd (`http://localhost:5030/shares`).

---

## Why this exists

Most “download then play” setups are a relay: search somewhere, download with slskd, tag with something else, serve with yet another app. P2PLibrary runs that loop itself:

1. You search or open an album from MusicBrainz.
2. Tracks you own stream from disk immediately.
3. Missing tracks enqueue a Soulseek job; the UI shows progress and failures in plain language.
4. Valid files land in `LIBRARY_PATH` and show up in Library / Home.

No user accounts. Open on the LAN. One container or `npm start`.

---

## Screenshots

### Home

Listen again, recently added, and what’s downloading — with a Downloads badge on the rail.

<p align="center">
  <img src="docs/images/home.png" alt="Home" width="900" />
</p>

### Explore

Collection-aware shelves when empty: **You might like** (stronger matches) and **Something different** (one vague pick). Search still hits MusicBrainz; greyed songs download on play.

<p align="center">
  <img src="docs/images/explore.png" alt="Explore You might like" width="900" />
</p>

### Full album

Release tracklist + ownership: white = owned, grey = missing (click / Download missing → Soulseek). Play / Shuffle / queue / playlist actions on the header.

<p align="center">
  <img src="docs/images/album.png" alt="Album page with greyed missing tracks" width="900" />
</p>

### Downloads monitor

Active jobs, disk free, Soulseek connected or not, failures with **Try again**, finished today.

<p align="center">
  <img src="docs/images/downloads.png" alt="Downloads monitor" width="900" />
</p>

### Library & Settings

| Library | Settings |
|:---:|:---:|
| <img src="docs/images/library.png" alt="Library songs" width="440" /> | <img src="docs/images/settings.png" alt="Settings Last.fm" width="440" /> |

---

## Quick start

### npm

```bash
git clone https://github.com/jrayala-livecode/P2PLibrary.git
cd P2PLibrary
cp example.env .env
# set SLSKD_URL, SLSKD_API_KEY, LIBRARY_PATH (and optional Last.fm keys)
npm install
npm run build
npm start
# open http://localhost:8787
```

### Desktop

Portable builds start the same server on `127.0.0.1` and a bundled unmodified slskd. Nothing listens on the LAN.

| Build | File | Notes |
| --- | --- | --- |
| Linux x86_64 | `P2PLibrary-0.2.0-linux-x86_64.AppImage` | `chmod +x`, then run. |
| Windows x64 | `P2PLibrary-0.2.0-win-x64.exe` | Portable, no installer. SmartScreen warns because it is unsigned. |
| macOS Apple Silicon | `P2PLibrary-0.2.0-mac-arm64.zip` | Unsigned: right-click, Open the first time. |

Downloads: [v0.2.0](https://github.com/jrayala-livecode/P2PLibrary/releases/tag/v0.2.0). Site: [jrayala-livecode.github.io/P2PLibrary](https://jrayala-livecode.github.io/P2PLibrary/).

First launch:

- **Sign in** with a Soulseek account, or **Create account**: Soulseek has no sign-up page, the first login with an unused name creates it.
- Pick the music folder. It is shared on Soulseek; clients that share nothing get banned.
- The app checks the login before saving anything. A wrong password shows inline; nothing hangs.

Later launches show a progress window (Soulseek client, login, library). If the saved account stops working you can fix it, continue without Soulseek, or quit.

Settings (`Ctrl+,`, or the link on the web Settings page): account, music and download folders, optional Last.fm API key and secret, fixed Soulseek listen port. Saving restarts the app. The menu also opens the data folder and the slskd log.

App data lives in `P2PLibrary-data` beside the portable file when that folder is writable, otherwise in the user data folder (`~/.local/share/p2plibrary`, `%LOCALAPPDATA%\P2PLibrary`, `~/Library/Application Support/P2PLibrary`). Set `P2P_DATA` to override.

Build locally:

```bash
npm ci
npm run dist:linux   # or dist:win / dist:mac
```

Output lands under `release/`. slskd is downloaded at build time and is not committed.

Dev (API + Vite UI):

```bash
npm run dev
```

### Docker

```bash
cp example.env .env   # edit paths + slskd
docker compose up -d --build
# http://localhost:8787
```

Compose mounts `LIBRARY_PATH` and `SLSKD_COMPLETED_PATH` from `.env`. Point `SLSKD_URL` at the host (`http://host.docker.internal:5030` from the container) when slskd runs on the host.

---

## At a glance (for humans and agents)

| Concern | Where it lives | Notes |
|---|---|---|
| Composition root | `src/app.ts` | Builds DB, MusicBrainz, slskd, Last.fm, scrobble; injects into routes |
| Config | `src/config.ts` + `.env` / `example.env` | Zod schema; never commit secrets |
| HTTP API | `src/http/routes/*.ts` | Registered only from `src/http/routes.ts` |
| UI routes | `src/ui/routes/*.svelte` + `src/ui/lib/routes.ts` | Path-based SPA (`/explore`, `/album/:id`, `/song/:id`, …) |
| Playback client | `src/ui/lib/playback.svelte.ts` | Queue + history + scrobble progress posts |
| Download worker | `src/worker/queueWorker.ts` | Search wait-until-complete, rank, download, validate, import |
| Library DB | `src/db/` SQLite | Tracks, jobs, settings, playlists, history |
| Discovery | `src/catalog/exploreSeed.ts`, `src/discovery/*`, `src/catalog/mbExplore.ts` | Last.fm first; MB artist-rels if similar APIs empty / Pro error 33 |
| Scrobble | `src/scrobble/gate.ts`, `src/scrobble/service.ts` | ≥50% or 240s; session in settings keys `lastfm_session` / `lastfm_user` |
| Tests | `tests/unit`, `tests/integration`, `tests/e2e` | Gate: `npm run verify:done` |
| Change log for agents | `cursor_change_history/history.md` | Prompt → operation history |

**Hard rules for contributors / coding agents**

- Soft cap ~250 lines per file; split before 400.
- New adapters registered in composition only (`app.ts` / `registerRoutes`) — no god-function branches.
- Business code receives collaborators; it does not construct DB/HTTP clients.
- Secrets → `.env` + placeholders in `example.env`.
- Features land on a branch; merge to `main` (not a long-lived `develop`).

---

## Features in depth

### Search & catalog

- Search songs / albums / artists against MusicBrainz.
- Artist page: bio-ish MB data, “Fans also like” (MB rels), Last.fm similar shelf when distinct.
- Album page: full release merge (`src/catalog/albumMerge.ts`) — missing songs greyed and downloadable.
- Song page (`/song/:mbid`): play + related shelves.
- MusicBrainz busy (503): retries, stale cache, UI Retry — pages do not blank forever (`src/discovery/mbTransport.ts`).

### Play & ownership

- Local play by recording MBID if a file is in the library.
- Otherwise enqueue download; player waits / shows busy toasts.
- Queue, add to playlist, multi-select (Ctrl/Shift/long-press), save queue as playlist.

### Soulseek / slskd

- Client waits until search `isComplete` (slskd 0.26+ lists results only after the search ends).
- Duration match allows ±3s vs MusicBrainz.
- Ranker prefers free upload slots.
- Interrupted jobs requeued on worker start.
- Required: share completed library in slskd.

### Discovery & Last.fm

| Mode | Needs | Behavior |
|---|---|---|
| Explore shelves | Library artists + MB (and/or Last.fm key) | Sample library → similar → exclude owned → “You might like” + one vague |
| Related shelves | Same | Artist / album / song / Now Playing “More like this” |
| Scrobble | `LASTFM_API_KEY` + `LASTFM_API_SECRET` + Settings Connect | Now playing; scrobble at 50% or 4 min |

If Last.fm returns **error 33 (Pro required)** for similar methods, discovery falls back to MusicBrainz; scrobble still works with a normal API account + secret + Connect.

### Downloads page

`GET /api/monitor` → tiles for in-flight count, disk free (`statfs` on library volume), Soulseek state; lists in progress / failed (plain reasons) / finished today.

---

## Configuration

Copy `example.env` → `.env`.

| Variable | Required | Purpose |
|---|---|---|
| `SLSKD_URL` | yes | slskd base URL |
| `SLSKD_API_KEY` | yes | slskd API key |
| `LIBRARY_PATH` | yes | Completed / playable music root |
| `SLSKD_COMPLETED_PATH` | no | Incoming completed downloads |
| `SLSKD_INCOMPLETE_PATH` | no | In-progress downloads |
| `DATA_DIR` / `STAGING_DIR` / `QUARANTINE_DIR` | no | App DB + staging |
| `HOST` / `PORT` | no | Default `0.0.0.0:8787` |
| `MUSICBRAINZ_CLIENT_ID` / `SECRET` | no | OAuth app ids (anonymous read still works with User-Agent) |
| `LASTFM_API_KEY` | no | Enables Last.fm similar when not Pro-gated |
| `LASTFM_API_SECRET` | no | Required for Connect + scrobble |

---

## HTTP surface (high level)

| Area | Examples |
|---|---|
| System | `GET /api/health`, settings |
| Search / catalog | `/api/search/*`, `/api/artists/:id`, `/api/releases/:id`, `/api/recordings/:id` |
| Library | `/api/library/{songs,albums,artists}` (paged), album merge views |
| Explore / related | `GET /api/explore`, related endpoints under catalog/related |
| Last.fm | `/api/lastfm/status`, connect / complete / disconnect |
| Scrobble | `POST /api/scrobble/progress` |
| Playlists / history / playback | `/api/playlists/*`, `/api/history`, stream routes |
| Monitor | `GET /api/monitor` |
| Art | `/api/art/*` |

Fake Last.fm / MusicBrainz adapters are used in tests and the e2e server (`scripts/e2e-server.ts`).

---

## Architecture sketch

```text
Browser (Svelte 5 SPA)
    │  REST + audio
    ▼
Hono (src/http) ── AppServices (src/app.ts)
    ├─ SQLite library / jobs / settings
    ├─ MusicBrainz (throttle, retry, cache)
    ├─ Last.fm (signed POST; soft-fail Pro 33)
    ├─ slskd client + download worker
    └─ ScrobbleService (session + gate)
```

Adapters implement small interfaces (`similarArtists`, `search`, …). Production wires HTTP; tests wire fakes.

---

## Tests

```bash
npm test                 # unit + integration (Vitest)
npm run test:e2e         # Playwright (needs build)
npm run verify:done      # svelte-check → unit → build → e2e (CI gate)
```

Required e2e names are listed in `scripts/verify-done-loop.mjs` (search, library, downloads, explore-discovery, visual, a11y, …).

Screenshots in `docs/images/` are live captures of a running instance for this README (not the Playwright visual baselines under `tests/e2e/visual.spec.ts-snapshots/`).

---

## What this is not

- Not a multi-source *arr stack (no torrents / Usenet / Tidal / Qobuz).
- Not ListenBrainz / AcoustID yet (placeholders only in `example.env`).
- Not a multi-user auth system — LAN trust model.
- Not a replacement for sharing etiquette on Soulseek.

Inspired in spirit by projects like [SoulSync](https://github.com/Nezreka/SoulSync) (self-hosted fetch + library honesty), but scoped to **MusicBrainz + slskd + local play** with a YTM-like UI.

---

## License / repo

GitHub: [jrayala-livecode/P2PLibrary](https://github.com/jrayala-livecode/P2PLibrary)

Default delivery branch: **`main`**.
