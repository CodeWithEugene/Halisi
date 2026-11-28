// Tables for trading, demo, receipts and Mshauri. Kept beside client.ts so the DB driver swap stays separate.
// Money columns are numeric, read back as strings.
import { db, ready } from "./client.js";

export const appReady = ready.then(() => db.exec(`
  alter table users add column if not exists mode text not null default 'demo';
  alter table users alter column mode set default 'demo';
  update users set mode = 'demo' where mode = 'practice'; -- renamed 23 Nov ("practice" is now "demo")
  create table if not exists previews (
    id uuid primary key,
    user_id uuid not null references users(id) on delete cascade,
    mode text not null,
    ticker text not null,
    asset_id text not null,
    side text not null,
    amount_usd numeric,
    qty numeric,
    est_qty numeric not null,
    fee numeric not null,
    reference_price numeric not null,
    snapshot jsonb not null,
    quote jsonb,
    estimated boolean not null default false,
    challenge text not null,
    plan_id uuid,
    expires_at timestamptz not null,
    used_at timestamptz,
    created_at timestamptz not null default now()
  );
  create table if not exists orders (
    id uuid primary key,
    public_id text unique not null,
    user_id uuid not null references users(id) on delete cascade,
    preview_id uuid references previews(id),
    mode text not null,
    tm_order_id text,
    ticker text not null,
    asset_id text not null,
    side text not null,
    status text not null,
    payloads jsonb,
    venue text,
    route_reason text,
    receipt jsonb,
    failure_reason text,
    created_at timestamptz not null default now(),
    final_at timestamptz
  );
  create index if not exists orders_user on orders(user_id, created_at desc);
  update orders set mode = 'demo' where mode = 'practice';
  create table if not exists demo_ledger (
    id bigserial primary key,
    user_id uuid not null references users(id) on delete cascade,
    order_id uuid references orders(id),
    ticker text not null,
    asset_id text not null,
    side text not null,
    qty numeric not null,
    usdc_delta numeric not null,
    fee numeric not null,
    created_at timestamptz not null default now()
  );
  create table if not exists saved_snapshots (
    key text primary key,
    body jsonb not null,
    at timestamptz not null default now()
  );
  create table if not exists plans (
    id uuid primary key,
    user_id uuid not null references users(id) on delete cascade,
    goal text not null,
    plan jsonb not null,
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
  );
`));
