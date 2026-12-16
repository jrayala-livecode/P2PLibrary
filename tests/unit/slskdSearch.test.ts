import { describe, expect, it } from "vitest";
import { HttpSlskdClient } from "../../src/download/slskdClient.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const RESPONSES = [
  {
    username: "peer",
    uploadSpeed: 500,
    hasFreeUploadSlot: true,
    queueLength: 0,
    files: [{ filename: "a\\b\\01 Song.flac", size: 10, length: 64 }],
  },
];

/** slskd that ends the search after `polls` status reads; responses are empty until then. */
function fakeSlskd(polls: number, responsesStatus = 200) {
  let reads = 0;
  let clock = 0;
  const calls: string[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push(`${init?.method ?? "GET"} ${path}`);
    if (init?.method === "POST") return json({ id: "s1" });
    if (path.endsWith("/responses")) return json(reads >= polls ? RESPONSES : [], responsesStatus);
    reads += 1;
    return json({ isComplete: reads >= polls });
  }) as typeof fetch;
  const client = new HttpSlskdClient("http://slskd", "key", fetchFn, {
    pollMs: 1000,
    deadlineMs: 10_000,
    sleep: async (ms) => void (clock += ms),
    now: () => clock,
  });
  return { client, calls, elapsed: () => clock };
}

describe("HttpSlskdClient.search", () => {
  it("waits for the search to end before it reads the responses", async () => {
    const s = fakeSlskd(4);
    const { id, candidates } = await s.client.search("artist song");
    expect(id).toBe("s1");
    expect(s.elapsed()).toBe(4000);
    expect(s.calls.filter((c) => c.endsWith("/responses"))).toHaveLength(1);
    expect(candidates).toEqual([
      expect.objectContaining({ username: "peer", length: 64, speed: 500, freeSlot: true, bitrate: null }),
    ]);
  });

  it("gives up waiting at the deadline and takes what there is", async () => {
    const s = fakeSlskd(1000);
    expect((await s.client.search("q")).candidates).toEqual([]);
    expect(s.elapsed()).toBe(10_000);
  });

  it("throws when the results cannot be read, so the job reports the cause", async () => {
    await expect(fakeSlskd(1, 500).client.search("q")).rejects.toThrow("500");
  });
});
