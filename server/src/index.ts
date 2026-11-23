import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { appReady } from "./db/app-tables.js";
import { env } from "./env.js";

await appReady;
serve({ fetch: app.fetch, port: env.PORT, hostname: "127.0.0.1" }, (i) => console.log(`api on http://localhost:${i.port}/api`));
