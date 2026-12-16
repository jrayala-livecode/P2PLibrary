// This file is used by cursor to log all prompt requests and code operations as a change history.
// For each prompt and operation, cursor will append entries in the following format:
//
// <PromptID>. Prompt: <prompt text>
// <PromptID>. Operation: <summary of code generated and reasoning>
//
// Cursor will automatically fill this file as changes are made.

1. Prompt: implement. (dark streaming GUI + playlists plan)
1. Operation: Shipped feature/gui-dark-ytm — availability enrichment, CAA art stubs, playlist schema/API/UI, dark YTM-style shell (SongRow/CoverArt/Shelf/AlbumCard/ArtistCard/AddToPlaylistSheet), artist bio/suggested, history nav, e2e (artist-nav, playlist with dedicated Grey Song MBID to avoid download race). verify:done green.

2. Prompt: YouTube Music-style Library UX Overhaul — implement the plan as specified (ytm-library-ux.plan.md), all to-dos.
2. Operation: Shipped feature/ytm-library-ux. Backend: paged library/search/home/history/playlist endpoints (offset/limit/total), legacy routes removed. UI: history-backed router with real links, single scroll pane with per-entry scroll restore, PageLoader/PagedSource sparse paging with in-place invalidation, virtua-based VirtualTrackList/VirtualGrid (fixed row heights), queue-based player (pure queueLogic, playback, media session, shortcuts, queue panel, now playing), rebuilt Home/Explore/Search-all/Library (chips, sort, filter, jump bar)/Artist/Album/Playlist/Review/Settings pages, YTM tokens + Roboto + responsive shell (rail, mini rail, bottom tab bar, queue sheet). Tests: 5,000-song e2e seed with reset endpoint; unit (routes, pageLoader, queueLogic, recentSearches, rowKeys), integration (paged API), Playwright desktop + mobile projects (virtual-list, scroll-restore, router, search, library, playlist, player, mobile, visual baselines, axe a11y). verify:done now runs svelte-check, unit, build, e2e. Reasoning: pagination and scroll bugs came from page-level scrolling and append-only lists; one scroll owner + virtualised fixed-height rows + keyed history entries make position deterministic and testable.

3. Prompt: add the musicbrainz key (OAuth client ID + secret for application "slsdkd").
3. Operation: Added MUSICBRAINZ_CLIENT_ID / MUSICBRAINZ_CLIENT_SECRET to .env (gitignored, real values) and placeholders to example.env. No code reads them yet: current MusicBrainz calls are anonymous read-only lookups that need only a User-Agent.
