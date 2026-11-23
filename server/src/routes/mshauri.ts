// Mshauri (S26–S27): goal → guarded plan with order cards. Each card goes through the normal preview → passkey flow.
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { guard, type Universe } from "../ai/guard.js";
import { draftPlan } from "../ai/planner.js";
import { db } from "../db/client.js";
import { env } from "../env.js";
import { AppError } from "../lib/http.js";
import { D } from "../lib/money.js";
import { practiceCash } from "../services/practice.js";
import { PRACTICE_CAP_USD } from "../services/trading.js";
import { requireUser, type Env } from "./auth.js";
import { curatedSnapshots } from "./markets.js";

export const mshauri = new Hono<Env>()
  .use(requireUser)
  .post("/plan", async (c) => {
    const r = z.object({ goal: z.string().trim().min(3).max(1000) }).safeParse(await c.req.json().catch(() => null));
    if (!r.success) throw new AppError(400, "bad_goal", "Tell Mshauri your goal in under 1,000 characters.");
    const u = c.var.user;
    // Limits live in the DB (serverless memory isn't shared): 3 plans a minute per user, a daily org cap.
    const { rows: [n] } = await db.query<{ mine: number; all: number }>(
      `select count(*) filter (where user_id = $1 and created_at > now() - interval '1 minute')::int mine,
              count(*) filter (where created_at > now() - interval '1 day')::int "all" from plans`, [u.id]);
    if (n.mine >= 3) throw new AppError(429, "rate_limited", "Slow down a little. Try again in a minute.");
    if (n.all >= env.AI_DAILY_PLAN_CAP) throw new AppError(503, "ai_busy", "Mshauri has planned a lot today. Try again tomorrow.");

    const snaps = await curatedSnapshots();
    const universe: Universe = new Map(snaps.filter((s) => s.check.listings.length).map((s) => [s.ticker, { name: s.name, badge: s.check.badge }]));
    const cash = u.mode === "practice" ? await practiceCash(u.id) : D(PRACTICE_CAP_USD); // live cash is checked again at preview
    const cap = u.mode === "live" ? env.TRADE_CAP_USD : PRACTICE_CAP_USD;
    const prices = snaps.filter((s) => universe.has(s.ticker)).map((s) => `${s.ticker} $${s.price} (${s.check.badge === "differ" ? "prices differ, excluded" : "ok"})`).join(", ");
    const context = `Mode: ${u.mode}. Cash available: $${cash.toFixed(2)}. Per-trade cap: $${cap}. Live prices: ${prices}.`;

    const raw = await draftPlan(r.data.goal, context, universe, c.get("requestId"));
    const plan = guard(raw, { universe, capUsd: cap, cashUsd: cash });
    if (!plan) throw new AppError(422, "ai_refused", "I can't help with that one. Try rephrasing your goal.");
    const id = randomUUID();
    await db.query("insert into plans (id, user_id, goal, plan, expires_at) values ($1, $2, $3, $4, $5)", [id, u.id, r.data.goal, JSON.stringify(plan), plan.expiresAt]);
    return c.json({ id, goal: r.data.goal, ...plan }, 201);
  })
  .get("/plans", async (c) => {
    const { rows } = await db.query<{ id: string; goal: string; plan: { summary: string }; created_at: string }>(
      "select id, goal, plan, created_at from plans where user_id = $1 order by created_at desc limit 20", [c.var.user.id]);
    return c.json(rows.map((r) => ({ id: r.id, goal: r.goal, summary: r.plan.summary, createdAt: r.created_at })));
  })
  .get("/plans/:id", async (c) => {
    const id = z.uuid().safeParse(c.req.param("id"));
    const { rows } = id.success
      ? await db.query<{ id: string; goal: string; plan: object }>("select id, goal, plan from plans where id = $1 and user_id = $2", [id.data, c.var.user.id])
      : { rows: [] };
    if (!rows[0]) throw new AppError(404, "not_found", "We couldn't find that plan.");
    return c.json({ id: rows[0].id, goal: rows[0].goal, ...rows[0].plan });
  });
