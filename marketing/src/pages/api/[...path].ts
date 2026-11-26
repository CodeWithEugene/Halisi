// /api/*: the Hono server (server/src) runs inside this site's Vercel function, so app, API and site share one origin (passkeys need that).
import type { APIRoute } from "astro";
import { app } from "../../../../server/src/app.ts";
import { appReady } from "../../../../server/src/db/app-tables.ts";

export const prerender = false;

export const ALL: APIRoute = async ({ request }) => {
  await appReady; // all tables, not just the auth ones
  return app.fetch(request);
};
