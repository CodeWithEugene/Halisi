// /api/*: the Hono server (server/src) runs inside this site's Vercel function, so app, API and site share one origin (passkeys need that).
import type { APIRoute } from "astro";
import { app } from "../../../../server/src/app.ts";
import { ready } from "../../../../server/src/db/client.ts";

export const prerender = false;

export const ALL: APIRoute = async ({ request }) => {
  await ready;
  return app.fetch(request);
};
