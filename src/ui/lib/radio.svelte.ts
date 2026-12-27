import { api } from "./api";
import type { TrackItem } from "./items";

export type RadioMode = "exploratory" | "basic" | "conservative";

export type RadioState = { mode: RadioMode; items: TrackItem[] };

export const MODE_COLOR: Record<RadioMode, string> = {
  exploratory: "#b388ff",
  basic: "#2dd4bf",
  conservative: "#f5b942",
};

let mode = $state<RadioMode>("basic");
let items = $state<TrackItem[]>([]);
let following = $state(false);

export const radio = {
  get mode() {
    return mode;
  },
  get items() {
    return items;
  },
  get following() {
    return following;
  },
  get color() {
    return MODE_COLOR[mode];
  },
  apply(state: RadioState) {
    mode = state.mode;
    items = state.items;
  },
  follow(on: boolean) {
    following = on;
  },
};

export async function loadRadio() {
  radio.apply(await api<RadioState>("/api/radio"));
}

export async function setRadioMode(next: RadioMode) {
  radio.apply(
    await api<RadioState>("/api/radio/mode", { method: "PUT", body: JSON.stringify({ mode: next }) }),
  );
}

export async function startRadio(hint?: { recordingMbid?: string; artist?: string; title?: string }) {
  const state = await api<RadioState>("/api/radio/start", {
    method: "POST",
    body: JSON.stringify(hint ?? {}),
  });
  radio.apply(state);
  radio.follow(true);
  return state.items;
}

/** Drop the song that ended or was skipped, and return the refilled list. */
export async function advanceRadio(recordingMbid: string) {
  const state = await api<RadioState>("/api/radio/advance", {
    method: "POST",
    body: JSON.stringify({ recordingMbid }),
  });
  radio.apply(state);
  return state.items;
}
