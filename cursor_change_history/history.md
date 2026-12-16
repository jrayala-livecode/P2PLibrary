// This file is used by cursor to log all prompt requests and code operations as a change history.
// For each prompt and operation, cursor will append entries in the following format:
//
// <PromptID>. Prompt: <prompt text>
// <PromptID>. Operation: <summary of code generated and reasoning>
//
// Cursor will automatically fill this file as changes are made.

1. Prompt: implement. (dark streaming GUI + playlists plan)
1. Operation: Shipped feature/gui-dark-ytm — availability enrichment, CAA art stubs, playlist schema/API/UI, dark YTM-style shell (SongRow/CoverArt/Shelf/AlbumCard/ArtistCard/AddToPlaylistSheet), artist bio/suggested, history nav, e2e (artist-nav, playlist with dedicated Grey Song MBID to avoid download race). verify:done green.
