import type { Hono } from "hono";
import type { AppServices } from "../../app.js";
import { isRadioMode } from "../../radio/pick.js";

export function registerRadioRoutes(app: Hono, s: AppServices) {
  app.get("/api/radio", (c) => c.json(s.radio.state()));

  app.put("/api/radio/mode", async (c) => {
    const body = await c.req.json<{ mode?: string }>().catch(() => ({}) as { mode?: string });
    if (!body.mode || !isRadioMode(body.mode)) {
      return c.json({ error: "mode must be exploratory, basic, or conservative" }, 400);
    }
    return c.json(s.radio.setMode(body.mode));
  });

  app.post("/api/radio/start", async (c) => {
    const body = await c.req
      .json<{ recordingMbid?: string; artist?: string; title?: string }>()
      .catch(() => ({}) as { recordingMbid?: string });
    return c.json(await s.radio.start(body));
  });

  app.post("/api/radio/advance", async (c) => {
    const body = await c.req
      .json<{ recordingMbid?: string }>()
      .catch(() => ({}) as { recordingMbid?: string });
    if (!body.recordingMbid) return c.json({ error: "recordingMbid required" }, 400);
    return c.json(await s.radio.advance(body.recordingMbid));
  });
}
