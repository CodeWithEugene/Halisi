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
  NODE_ENV: z.string().default("development"),
});

export const env = Env.parse(process.env);
export const origins = env.RP_ORIGINS.split(",").map((o) => o.trim());
export const isProd = env.NODE_ENV === "production";
