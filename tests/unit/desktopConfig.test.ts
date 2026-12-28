import { describe, expect, it } from "vitest";
import { defaultUserRoot, layout, portableDir, resolveRoot } from "../../desktop/paths.js";
import { setupReady, slskdYaml } from "../../desktop/slskdConfig.js";

describe("desktop paths", () => {
  it("prefers the folder beside an AppImage", () => {
    expect(portableDir({ APPIMAGE: "/opt/P2PLibrary.AppImage" })).toBe("/opt");
    expect(portableDir({ PORTABLE_EXECUTABLE_DIR: "D:\\Apps" })).toBe("D:\\Apps");
  });

  it("falls back to the user data folder", () => {
    expect(defaultUserRoot("linux", {}, "/home/ana")).toBe("/home/ana/.local/share/p2plibrary");
    expect(resolveRoot({ P2P_DATA: "/tmp/p2p-test" })).toBe("/tmp/p2p-test");
  });

  it("keeps downloads outside the music library", () => {
    const paths = layout("/data/p2p");
    expect(paths.incoming).toBe("/data/p2p/incoming");
    expect(paths.setup).toBe("/data/p2p/setup.json");
  });
});

describe("slskd config", () => {
  it("binds locally, shares the music folder, and quotes secrets", () => {
    const yaml = slskdYaml(
      {
        username: "ana",
        password: 'p"ass',
        libraryPath: "/music/ana",
        apiKey: "abc123",
        webPort: 5030,
      },
      { incoming: "/data/incoming", incomplete: "/data/incomplete" },
      50311,
    );
    expect(yaml).toContain('ip_address: 127.0.0.1');
    expect(yaml).toContain("disabled: true");
    expect(yaml).toContain('- "/music/ana"');
    expect(yaml).toContain('password: "p\\"ass"');
    expect(yaml).toContain("role: readwrite");
    expect(yaml).toContain("listen_port: 50311");
  });

  it("honours a fixed listen port and a custom downloads folder", () => {
    const yaml = slskdYaml(
      { username: "ana", password: "x", libraryPath: "/music", apiKey: "k", webPort: 5030, listenPort: 2234, downloadsPath: "/dl" },
      { incoming: "/data/incoming", incomplete: "/data/incomplete" },
      50311,
    );
    expect(yaml).toContain("listen_port: 2234");
    expect(yaml).toContain('downloads: "/dl"');
  });

  it("rejects an incomplete setup", () => {
    expect(setupReady({ username: "ana" })).toBe(false);
    expect(setupReady({ username: "ana", password: "x", libraryPath: "/m", apiKey: "k", webPort: 1 })).toBe(true);
  });
});
