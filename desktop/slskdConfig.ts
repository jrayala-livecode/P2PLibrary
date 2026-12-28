export type SlskdSetup = {
  username: string;
  password: string;
  libraryPath: string;
  apiKey: string;
  webPort: number;
  /** Where finished downloads land. Defaults to the incoming folder under the data root. */
  downloadsPath?: string;
  /** Soulseek listen port. 0 or missing means pick a free one at start. */
  listenPort?: number;
  lastfmApiKey?: string;
  lastfmApiSecret?: string;
};

const yaml = (value: string) => JSON.stringify(value);

/** Local-only slskd config. The music folder is shared so Soulseek does not ban the client. */
export function slskdYaml(
  setup: SlskdSetup,
  dirs: { incoming: string; incomplete: string },
  listenPort: number,
): string {
  const downloads = setup.downloadsPath?.trim() || dirs.incoming;
  return `soulseek:
  username: ${yaml(setup.username)}
  password: ${yaml(setup.password)}
  listen_port: ${setup.listenPort || listenPort}
directories:
  incomplete: ${yaml(dirs.incomplete)}
  downloads: ${yaml(downloads)}
shares:
  directories:
    - ${yaml(setup.libraryPath)}
web:
  port: ${setup.webPort}
  ip_address: 127.0.0.1
  https:
    disabled: true
  authentication:
    disabled: false
    username: p2plibrary
    password: ${yaml(setup.apiKey)}
    api_keys:
      p2plibrary:
        key: ${yaml(setup.apiKey)}
        role: readwrite
        cidr: 127.0.0.1/32,::1/128
`;
}

export function setupReady(setup: Partial<SlskdSetup> | null): setup is SlskdSetup {
  return Boolean(
    setup?.username?.trim() &&
      setup.password &&
      setup.libraryPath?.trim() &&
      setup.apiKey &&
      setup.webPort,
  );
}
