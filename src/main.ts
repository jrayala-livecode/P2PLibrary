import { serve } from "@hono/node-server";
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";

async function main() {
  const config = loadConfig();
  const { app } = await createApp({ config });
  serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, (info) => {
    console.info(`P2PLibrary listening on http://${info.address}:${info.port}`);
    console.info("Reminder: slskd must share your completed library folder to avoid Soulseek bans.");
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
