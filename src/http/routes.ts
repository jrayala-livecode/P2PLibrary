import type { Hono } from "hono";
import type { AppServices } from "../app.js";
import { registerArtRoutes } from "./routes/art.js";
import { registerCatalogRoutes } from "./routes/catalog.js";
import { registerExploreRoutes } from "./routes/explore.js";
import { registerHomeRoutes } from "./routes/home.js";
import { registerLastFmRoutes } from "./routes/lastfm.js";
import { registerLibraryRoutes } from "./routes/library.js";
import { registerMonitorRoutes } from "./routes/monitor.js";
import { registerPlaybackRoutes } from "./routes/playback.js";
import { registerPlaylistRoutes } from "./routes/playlists.js";
import { registerRadioRoutes } from "./routes/radio.js";
import { registerRelatedRoutes } from "./routes/related.js";
import { registerReviewRoutes } from "./routes/review.js";
import { registerSearchRoutes } from "./routes/search.js";
import { registerSystemRoutes } from "./routes/system.js";
import { registerUpstreamErrors } from "./upstreamErrors.js";

/** The one place where route modules are attached to the app. */
export function registerRoutes(app: Hono, s: AppServices) {
  registerUpstreamErrors(app);
  registerSystemRoutes(app, s);
  registerArtRoutes(app, s);
  registerSearchRoutes(app, s);
  registerCatalogRoutes(app, s);
  registerLibraryRoutes(app, s);
  registerExploreRoutes(app, s);
  registerRelatedRoutes(app, s);
  registerLastFmRoutes(app, s);
  registerHomeRoutes(app, s);
  registerPlaylistRoutes(app, s);
  registerRadioRoutes(app, s);
  registerPlaybackRoutes(app, s);
  registerMonitorRoutes(app, s);
  registerReviewRoutes(app, s);
}
