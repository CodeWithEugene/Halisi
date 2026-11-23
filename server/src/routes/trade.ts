// Trade flow S11–S17 and receipts. Every money action needs the user's passkey.
import { Hono, type Context } from "hono";
import { z } from "zod";
import { db } from "../db/client.js";
import { AppError } from "../lib/http.js";
import { bookPractice, executeLive, placeLive, preview, publicReceipt, refresh } from "../services/trading.js";
import { AssertionBody, countryGate, intentOptions, requireUser, verifyIntent, type Env } from "./auth.js";

const Amount = z.string().regex(/^\d{1,9}(\.\d{1,8})?$/);
const PreviewBody = z.object({
  ticker: z.string().regex(/^[A-Za-z0-9.]{1,12}$/), side: z.enum(["buy", "sell"]),
  amountUsd: Amount.optional(), qty: Amount.optional(), planId: z.uuid().optional(),
});
const Id = z.uuid();

async function body<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const r = schema.safeParse(await c.req.json().catch(() => null));
  if (!r.success) throw new AppError(400, "bad_request", "Something went wrong. Try again.");
  return r.data;
}
const id = (c: Context) => {
  const r = Id.safeParse(c.req.param("id"));
  if (!r.success) throw new AppError(404, "not_found", "We couldn't find that order.");
  return r.data;
};

export const receipts = new Hono<Env>().get("/receipts/:publicId", async (c) => {
  const pid = c.req.param("publicId");
  if (!/^[A-Za-z0-9_-]{10}$/.test(pid)) throw new AppError(404, "not_found", "We couldn't find that receipt.");
  c.header("referrer-policy", "no-referrer");
  return c.json(await publicReceipt(pid));
});

export const trade = new Hono<Env>()
  .use(requireUser)
  .use(async (c, next) => { countryGate(c); await next(); })
  .post("/preview", async (c) => {
    const p = await preview(c.var.user, await body(c, PreviewBody), c.get("requestId"));
    // Practice approval is a passkey assertion over this preview's challenge; live approval signs the order payloads.
    return c.json({ ...p, challenge: undefined, approve: p.mode === "practice" ? await intentOptions(c.var.user.id, p.challenge) : null });
  })
  .post("/practice", async (c) => {
    const { previewId, response } = await body(c, z.object({ previewId: Id, response: AssertionBody.shape.response }));
    const { rows } = await db.query<{ challenge: string }>("select challenge from previews where id = $1 and user_id = $2", [previewId, c.var.user.id]);
    if (!rows[0]) throw new AppError(404, "not_found", "We couldn't find that preview.");
    await verifyIntent(c.var.user.id, rows[0].challenge, response);
    return c.json(await bookPractice(c.var.user, previewId), 201);
  })
  .post("/orders", async (c) => {
    const { previewId } = await body(c, z.object({ previewId: Id }));
    return c.json(await placeLive(c.var.user, previewId, c.get("requestId")), 201);
  })
  .post("/orders/:id/execute", async (c) => {
    const { signatures } = await body(c, z.object({ signatures: z.array(z.string().min(1).max(8192)).min(1).max(10) }));
    return c.json(await executeLive(c.var.user, id(c), signatures, c.get("requestId")));
  })
  .get("/orders/:id", async (c) => c.json(await refresh(c.var.user, id(c), c.get("requestId"))));
