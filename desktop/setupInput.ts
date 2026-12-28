import { newApiKey } from "./store.js";
import type { SlskdSetup } from "./slskdConfig.js";

export type SetupInput = {
  username: string;
  password: string;
  libraryPath: string;
  downloadsPath?: string;
  lastfmApiKey?: string;
  lastfmApiSecret?: string;
  listenPort?: number;
};

export function validateInput(input: SetupInput): string | null {
  if (!input.username?.trim() || !input.password || !input.libraryPath?.trim()) {
    return "Enter a username, password, and music folder.";
  }
  if (/\s/.test(input.username.trim())) return "Usernames cannot contain spaces.";
  const port = input.listenPort ?? 0;
  if (!Number.isInteger(port) || port < 0 || port > 65535) return "The listen port must be between 0 and 65535.";
  if (Boolean(input.lastfmApiKey?.trim()) !== Boolean(input.lastfmApiSecret?.trim())) {
    return "Enter both the Last.fm key and secret, or neither.";
  }
  return null;
}

/** Merge user input with what is already saved, keeping the local API key stable. */
export function mergeSetup(input: SetupInput, previous: SlskdSetup | null): SlskdSetup {
  return {
    username: input.username.trim(),
    password: input.password,
    libraryPath: input.libraryPath.trim(),
    apiKey: previous?.apiKey ?? newApiKey(),
    webPort: previous?.webPort ?? 5030,
    downloadsPath: input.downloadsPath?.trim() || undefined,
    lastfmApiKey: input.lastfmApiKey?.trim() || undefined,
    lastfmApiSecret: input.lastfmApiSecret?.trim() || undefined,
    listenPort: input.listenPort || undefined,
  };
}
