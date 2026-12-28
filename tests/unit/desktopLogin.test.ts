import { describe, expect, it } from "vitest";
import { loginFailureReason, parseServerState } from "../../desktop/soulseek.js";
import { mergeSetup, validateInput } from "../../desktop/setupInput.js";

describe("soulseek login state", () => {
  it("maps slskd server state", () => {
    expect(parseServerState({ isLoggedIn: true, state: "Connected, LoggedIn" })).toBe("logged_in");
    expect(parseServerState({ isLoggedIn: false, isTransitioning: true, state: "Connecting" })).toBe("connecting");
    expect(parseServerState({ isLoggedIn: false, isTransitioning: false, state: "Disconnected" })).toBe("failed");
    expect(parseServerState(null)).toBe("connecting");
    expect(parseServerState({ server: { isLoggedIn: true } })).toBe("logged_in");
  });

  it("explains a failed login from the log", () => {
    expect(loginFailureReason("[ERR] Login failed: INVALIDPASS")).toMatch(/Wrong password/);
    expect(loginFailureReason("Failed to connect to server: No such host")).toMatch(/internet/);
    expect(loginFailureReason("[INF] Connected and logged in")).toBeNull();
  });
});

describe("setup input", () => {
  const base = { username: "ana", password: "secret", libraryPath: "/music" };

  it("validates required fields and pairs", () => {
    expect(validateInput(base)).toBeNull();
    expect(validateInput({ ...base, username: "an a" })).toMatch(/spaces/);
    expect(validateInput({ ...base, password: "" })).toMatch(/Enter/);
    expect(validateInput({ ...base, lastfmApiKey: "k" })).toMatch(/Last\.fm/);
    expect(validateInput({ ...base, listenPort: 70000 })).toMatch(/port/);
  });

  it("keeps the saved api key and drops empty optionals", () => {
    const previous = { ...base, apiKey: "keep", webPort: 5030 };
    const merged = mergeSetup({ ...base, downloadsPath: " ", listenPort: 0 }, previous);
    expect(merged.apiKey).toBe("keep");
    expect(merged.downloadsPath).toBeUndefined();
    expect(merged.listenPort).toBeUndefined();
    expect(mergeSetup(base, null).apiKey).toHaveLength(48);
  });
});
