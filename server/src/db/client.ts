// Postgres when DATABASE_URL is set (production: Neon), else PGlite (Postgres in a folder) for dev and tests.
// shortcut: schema via `create table if not exists`, no migrations tool yet; add Drizzle when the schema starts changing.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { env } from "../env.js";

type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }>;
export type Db = { query: Query; exec(sql: string): Promise<unknown>; transaction<T>(fn: (tx: { query: Query }) => Promise<T>): Promise<T> };

async function postgres(url: string): Promise<Db> {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: url, max: 5 });
  const query: Query = async (sql, params) => ({ rows: (await pool.query(sql, params)).rows });
  return {
    query,
    exec: (sql) => pool.query(sql),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn({ query: async (sql, params) => ({ rows: (await client.query(sql, params)).rows }) });
        await client.query("commit");
        return out;
      } catch (e) {
        await client.query("rollback");
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

async function pglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = env.NODE_ENV === "test" ? undefined : resolve(import.meta.dirname, "../../..", env.DATA_DIR);
  if (dir) mkdirSync(dir, { recursive: true });
  return new PGlite(dir) as unknown as Db;
}

export const db = env.DATABASE_URL ? await postgres(env.DATABASE_URL) : await pglite();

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
