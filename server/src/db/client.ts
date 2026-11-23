// PGlite locally (Postgres in a folder). shortcut: no migrations tool yet; switch to Drizzle + Neon when deploying.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { env } from "../env.js";

const dir = env.NODE_ENV === "test" ? undefined : resolve(import.meta.dirname, "../../..", env.DATA_DIR);
if (dir) mkdirSync(dir, { recursive: true });
export const db = new PGlite(dir);

export const ready = db.exec(`
  create table if not exists users (
    id uuid primary key,
    tm_user_id uuid not null,
    display_name text,
    country text,
    signer_mode text not null default 'passkey',
    wallets jsonb not null default '[]',
    created_at timestamptz not null default now()
  );
  create table if not exists credentials (
    id text primary key,
    user_id uuid not null references users(id) on delete cascade,
    public_key text not null,
    counter bigint not null default 0,
    transports text[] not null default '{}',
    created_at timestamptz not null default now()
  );
  create table if not exists sessions (
    id text primary key,
    user_id uuid not null references users(id) on delete cascade,
    expires_at timestamptz not null
  );
`);
