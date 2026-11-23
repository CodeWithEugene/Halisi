// /app/*: the React app's index.html for every route (client-side routing). Its assets are copied to public/app at build (see vercel.json).
import type { APIRoute } from "astro";
import html from "../../../../client/dist/index.html?raw";

export const prerender = false;

export const GET: APIRoute = () => new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
