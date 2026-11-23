// The only place that reads process.env. Fails fast on a bad config.
import { z } from "zod";

const Env = z.object({
  PORT: z.coerce.number().default(8787),
  TM_API_BASE: z.string().url().default("https://api.truemarkets.co"),
  TM_KEY_FILE: z.string().default("secrets/tm-org-key.json"),
  TM_ORG_KEY_JSON: z.string().optional(), // production: the key file's JSON in an env var
  SESSION_SECRET: z.string().min(32).optional(),
  RP_ID: z.string().default("localhost"),
  RP_ORIGINS: z.string().default("http://localhost:4321,http://localhost:5173"),
  DATA_DIR: z.string().default(".data/pglite"), // relative to the repo root
  DATABASE_URL: z.string().url().optional(), // production Postgres; unset means local PGlite
  NODE_ENV: z.string().default("development"),
  ANTHROPIC_API_KEY: z.string().optional(), // Mshauri is offline without it
  DEMO_START_USD: z.string().regex(/^\d+(\.\d+)?$/).default("1000"),
  TRADE_CAP_USD: z.string().regex(/^\d+(\.\d+)?$/).default("25"), // live trades
  DAILY_CAP_USD: z.string().regex(/^\d+(\.\d+)?$/).default("50"), // live trades
  AI_DAILY_PLAN_CAP: z.coerce.number().default(200), // org-wide Mshauri plans per day
}).refine((e) => e.NODE_ENV !== "production" || (e.DATABASE_URL && e.SESSION_SECRET && e.TM_ORG_KEY_JSON), {
  message: "production needs DATABASE_URL, SESSION_SECRET and TM_ORG_KEY_JSON",
});

export const env = Env.parse(process.env);
export const origins = env.RP_ORIGINS.split(",").map((o) => o.trim());
export const isProd = env.NODE_ENV === "production";
