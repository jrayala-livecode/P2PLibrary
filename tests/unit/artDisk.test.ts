import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ArtDisk, extFor } from "../../src/discovery/artDisk.js";

describe("ArtDisk", () => {
  it("writes and reads by kind/id", () => {
    const root = mkdtempSync(join(tmpdir(), "art-disk-"));
    try {
      const disk = new ArtDisk(root);
      const body = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
      disk.write("artist", "abc", body, "image/jpeg");
      const hit = disk.read("artist", "abc");
      expect(hit?.contentType).toBe("image/jpeg");
      expect(hit?.body.equals(body)).toBe(true);
      expect(disk.read("release", "abc")).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("maps content types to extensions", () => {
    expect(extFor("image/png")).toBe("png");
    expect(extFor("image/jpeg; charset=binary")).toBe("jpg");
  });
});
