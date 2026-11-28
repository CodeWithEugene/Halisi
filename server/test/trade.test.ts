import "./env.js";
import { readFileSync } from "node:fs";
import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mockGateway, type MockState } from "./mock-gateway.js";

const { app } = await import("../src/app.js");
const { appReady } = await import("../src/db/app-tables.js");
const { db } = await import("../src/db/client.js");
const { setClient } = await import("../src/ai/planner.js");
const { resetCatalogCache } = await import("../src/market/catalog.js");

const ORIGIN = "http://localhost:4321";
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

// A test passkey: P-256 key, COSE public key in the credentials table, assertions signed like an authenticator would.
function makePasskey() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
  const cose = Buffer.concat([Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]), Buffer.from(jwk.x, "base64url"),
    Buffer.from([0x22, 0x58, 0x20]), Buffer.from(jwk.y, "base64url")]);
  let counter = 0;
  const id = b64(randomUUID());
  return {
    id, cose: b64(cose),
    assert(challenge: string) {
      const clientData = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge, origin: ORIGIN, crossOrigin: false }));
      const ctr = Buffer.alloc(4); ctr.writeUInt32BE(++counter);
      const authData = Buffer.concat([createHash("sha256").update("localhost").digest(), Buffer.from([0x05]), ctr]);
      const signature = sign("sha256", Buffer.concat([authData, createHash("sha256").update(clientData).digest()]), privateKey);
      return { id, rawId: id, type: "public-key", clientExtensionResults: {},
        response: { clientDataJSON: b64(clientData), authenticatorData: b64(authData), signature: b64(signature) } };
    },
  };
}

// Shape of @turnkey/webauthn-stamper's stampHeaderValue; only credentialId matters to Halisi.
const stamp = (credentialId: string) => JSON.stringify({ authenticatorData: "a", clientDataJson: "c", credentialId, signature: "s" });

async function makeUser() {
  const userId = randomUUID(), token = randomUUID(), pk = makePasskey();
  await db.query("insert into users (id, tm_user_id, wallets) values ($1, $2, $3)", [userId, randomUUID(), JSON.stringify([{ address: "So1", chain_family: "solana" }])]);
  await db.query("insert into credentials (id, user_id, public_key) values ($1, $2, $3)", [pk.id, userId, pk.cose]);
  await db.query("insert into sessions (id, user_id, expires_at) values ($1, $2, now() + interval '1 day')", [createHash("sha256").update(token).digest("hex"), userId]);
  const headers = { cookie: `halisi_session=${token}`, origin: ORIGIN, "content-type": "application/json" };
  return {
    pk,
    get: (path: string) => app.request(`/api${path}`, { headers }),
    post: (path: string, body: unknown) => app.request(`/api${path}`, { method: "POST", headers, body: JSON.stringify(body) }),
  };
}

let gw: MockState;
beforeAll(() => appReady);
beforeEach(() => { resetCatalogCache(); gw = mockGateway(); });
afterAll(() => vi.unstubAllGlobals());

describe("markets", () => {
  it("lists curated stocks with a Real-Price badge and market status", async () => {
    const res = await app.request("/api/markets");
    const { stocks, status } = await res.json();
    expect(typeof status.open).toBe("boolean");
    const aapl = stocks.find((s: any) => s.ticker === "AAPL");
    expect(aapl.check.listings).toHaveLength(2);
    expect(aapl.price).toBe("350.5000");
    expect(stocks.find((s: any) => s.ticker === "NVDA").check.listings.find((l: any) => l.symbol === "NVDAon").outlier).toBe(true);
  });
  it("stock detail has a chart and every listing; unknown → 404", async () => {
    const d = await (await app.request("/api/markets/aapl")).json();
    expect(d.listings).toHaveLength(2);
    const ch = await (await app.request("/api/markets/aapl/chart?range=1W")).json();
    expect(ch.range).toBe("1W");
    expect(ch.points.length).toBeGreaterThan(0);
    expect((await app.request("/api/markets/ZZZZ")).status).toBe(404);
  });
  it("unknown API paths stay 404, not 401", async () => {
    expect((await app.request("/api/nope")).status).toBe(404);
  });
});

describe("demo trade (preview → passkey → ledger → receipt)", () => {
  it("buys, shows the receipt publicly, updates portfolio and activity", async () => {
    const u = await makeUser();
    const p = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "10" })).json();
    expect(p).toMatchObject({ mode: "demo", ticker: "AAPL", side: "buy", listing: { symbol: "AAPLX" } });
    expect(gw.calls.find((c) => c.path === "/v1/gateway/quotes")!.body).toEqual({ asset_id: expect.any(String), qty: "10.00", qty_unit: "quote", side: "buy" });
    expect(gw.calls.some((c) => c.path === "/v1/gateway/orders")).toBe(false); // demo never creates a True Markets order

    const done = await u.post("/trade/demo", { previewId: p.previewId, response: u.pk.assert(p.approve.challenge) });
    expect(done.status).toBe(201);
    const { receipt } = await done.json();
    expect(receipt).toMatchObject({ mode: "demo", side: "buy", ticker: "AAPL", txUrl: null });

    const pub = await (await app.request(`/api/receipts/${receipt.publicId}`)).json();
    expect(pub.amountUsd).toBe(receipt.amountUsd);
    expect(JSON.stringify(pub)).not.toMatch(/user|wallet|So1/i);

    const port = await (await u.get("/portfolio")).json();
    expect(port.holdings[0]).toMatchObject({ ticker: "AAPL" });
    expect(Number(port.cash)).toBeLessThan(1000);
    const act = await (await u.get("/activity")).json();
    expect(act.items[0]).toMatchObject({ kind: "buy", ticker: "AAPL", publicId: receipt.publicId });

    // The same preview can't be booked twice.
    const again = await u.post("/trade/demo", { previewId: p.previewId, response: u.pk.assert(p.approve.challenge) });
    expect((await again.json()).error.code).toBe("already_submitted");
  });
  it("falls back to the next-closest listing when True Markets won't quote the closest", async () => {
    const u = await makeUser();
    gw.quoteDenied = ["NVDAX"];
    const p = await (await u.post("/trade/preview", { ticker: "NVDA", side: "buy", amountUsd: "10" })).json();
    expect(p.listing.symbol).toBe("NVDA");
    expect(p.listing.reason).toMatch(/NVDAX .* couldn't quote/);
    expect(p.estimated).toBe(false);
    gw.quoteDenied = ["NVDAX", "NVDA", "NVDAC"];
    const est = await (await u.post("/trade/preview", { ticker: "NVDA", side: "buy", amountUsd: "10" })).json();
    expect(est.estimated).toBe(true); // demo only; live would refuse
  });
  it("prices demo from a quote-only create-order when /quotes is refused (unfunded wallet, nothing executed)", async () => {
    const u = await makeUser();
    gw.quoteDenied = ["AAPLX", "AAPLC"];
    gw.orderQuoteOnly = true;
    const p = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "10" })).json();
    expect(p).toMatchObject({ estimated: false, qty: "0.0285", fee: "0.00", issues: [] });
    expect(gw.calls.find((c) => c.path === "/v1/gateway/orders")!.body).toMatchObject({ qty: "10.00", qty_unit: "quote", type: "market" });
    const { receipt } = await (await u.post("/trade/demo", { previewId: p.previewId, response: u.pk.assert(p.approve.challenge) })).json();
    expect(receipt.qty).toBe("0.0285");
    expect(gw.calls.some((c) => c.path.endsWith("/execute"))).toBe(false);
  });
  it("rejects another user's passkey, over-cap amounts and selling what you don't hold", async () => {
    const u = await makeUser(), other = await makeUser();
    const p = await (await u.post("/trade/preview", { ticker: "SPY", side: "buy", amountUsd: "5" })).json();
    const bad = await u.post("/trade/demo", { previewId: p.previewId, response: other.pk.assert(p.approve.challenge) });
    expect((await bad.json()).error.code).toBe("verification_failed");
    expect((await (await u.post("/trade/preview", { ticker: "SPY", side: "buy", amountUsd: "500" })).json()).error.code).toBe("over_cap");
    expect((await (await u.post("/trade/preview", { ticker: "SPY", side: "sell", qty: "1" })).json()).error.code).toBe("insufficient_balance");
  });
  it("sells part of a demo holding", async () => {
    const u = await makeUser();
    const b = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "20" })).json();
    await u.post("/trade/demo", { previewId: b.previewId, response: u.pk.assert(b.approve.challenge) });
    const s = await (await u.post("/trade/preview", { ticker: "AAPL", side: "sell", amountUsd: "5" })).json();
    expect(s.side).toBe("sell");
    const { receipt } = await (await u.post("/trade/demo", { previewId: s.previewId, response: u.pk.assert(s.approve.challenge) })).json();
    expect(receipt.side).toBe("sell");
    const port = await (await u.get("/portfolio")).json();
    expect(Number(port.holdings[0].qty)).toBeGreaterThan(0);
  });
});

describe("live trade (mocked Gateway; never real money)", () => {
  it("needs USDC to go live", async () => {
    const u = await makeUser();
    expect((await (await u.post("/account/mode", { mode: "live" })).json()).error.code).toBe("no_funds");
  });
  it("create → payloads → execute → receipt with tx link", async () => {
    const u = await makeUser();
    gw.balances = [{ symbol: "USDC", chain: "solana", total: "20", available: "20" }];
    expect((await (await u.post("/account/mode", { mode: "live" })).json()).mode).toBe("live");
    const p = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "10" })).json();
    expect(p).toMatchObject({ mode: "live", approve: null });
    const o = await (await u.post("/trade/orders", { previewId: p.previewId })).json();
    expect(o.payloads).toEqual(["p1"]);
    expect(o.credentialIds).toEqual([u.pk.id]);
    const create = gw.calls.find((c) => c.path === "/v1/gateway/orders")!;
    expect(create.body).toMatchObject({ qty: "10.00", qty_unit: "quote", side: "buy", type: "market" });
    expect(create.onBehalfOf).toBeTruthy();
    const ex = await (await u.post(`/trade/orders/${o.orderId}/execute`, { signatures: [stamp(u.pk.id)] })).json();
    expect(gw.calls.find((c) => c.path.endsWith("/execute"))!.body).toEqual({ signatures: [stamp(u.pk.id)], auth_type: "web_authn" });
    expect(ex.status).toBe("complete");
    expect(ex.receipt.txUrl).toBe("https://solscan.io/tx/5abc");
    expect(ex.receipt.route).toMatch(/Best price/);
  });
  it("over the live cap, and quote_stale on execute reads the error code", async () => {
    const u = await makeUser();
    gw.balances = [{ symbol: "USDC", chain: "solana", total: "100", available: "100" }];
    await u.post("/account/mode", { mode: "live" });
    expect((await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "30" })).json()).error.code).toBe("over_cap");
    const p = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "10" })).json();
    const o = await (await u.post("/trade/orders", { previewId: p.previewId })).json();
    gw.executeStatus = 422;
    const res = await u.post(`/trade/orders/${o.orderId}/execute`, { signatures: [stamp(u.pk.id)] });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("quote_stale");
  });
  it("sells a whole holding worth under $1, but not part of one (28 Nov: $1 of Apple was worth $0.99)", async () => {
    const u = await makeUser();
    const aaplx = JSON.parse(readFileSync(new URL("./fixtures/assets-stock-2026-11-23.json", import.meta.url), "utf8")).data.find((a: any) => a.symbol === "AAPLX");
    gw.balances = [{ symbol: "USDC", chain: "solana", total: "9", available: "9" }, { asset_id: aaplx.id, symbol: "AAPLX", chain: "solana", total: "0.00276088", available: "0.00276088" }];
    await u.post("/account/mode", { mode: "live" });
    const all = await (await u.post("/trade/preview", { ticker: "AAPL", side: "sell", qty: "0.00276088" })).json();
    expect(all.previewId).toBeTruthy();
    const part = await (await u.post("/trade/preview", { ticker: "AAPL", side: "sell", qty: "0.001" })).json();
    expect(part.error.code).toBe("amount_below_minimum");
  });
  it("refuses another account's passkey before anything reaches True Markets (28 Nov live failure)", async () => {
    const u = await makeUser(), other = await makeUser();
    gw.balances = [{ symbol: "USDC", chain: "solana", total: "20", available: "20" }];
    await u.post("/account/mode", { mode: "live" });
    const p = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "1" })).json();
    const o = await (await u.post("/trade/orders", { previewId: p.previewId })).json();
    const res = await u.post(`/trade/orders/${o.orderId}/execute`, { signatures: [stamp(other.pk.id)] });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("wrong_passkey");
    expect(gw.calls.some((c) => c.path.endsWith("/execute"))).toBe(false);
    const again = await (await u.post(`/trade/orders/${o.orderId}/execute`, { signatures: [stamp(u.pk.id)] })).json();
    expect(again.status).toBe("complete"); // the same order can still be approved with the right passkey
  });
});

describe("Mshauri", () => {
  it("returns a guarded plan with order cards and limits users to 3 a minute", async () => {
    const u = await makeUser();
    setClient({ messages: { parse: async () => ({ stop_reason: "end_turn", parsed_output: {
      language: "en", summary: "Start broad", horizon: "3 years", risk_level: "low", first_amount_usd: 20, monthly_amount_usd: 20,
      allocations: [{ ticker: "SPY", percent: 70, rationale: "r" }, { ticker: "TSLA", percent: 30, rationale: "r" }, { ticker: "BTC", percent: 10, rationale: "r" }], risks: ["x"] } }) } } as never);
    const res = await u.post("/mshauri/plan", { goal: "Save $20 a month for 3 years" });
    expect(res.status).toBe(201);
    const plan = await res.json();
    expect(plan.allocations.map((a: any) => a.ticker)).toEqual(["SPY"]); // TSLA has no mocked price, BTC isn't allowed
    expect(plan.orders[0]).toMatchObject({ ticker: "SPY", amountUsd: "20.00" });
    expect((await (await u.get(`/mshauri/plans/${plan.id}`)).json()).summary).toBe("Start broad");
    await u.post("/mshauri/plan", { goal: "again" });
    await u.post("/mshauri/plan", { goal: "again" });
    expect((await (await u.post("/mshauri/plan", { goal: "again" })).json()).error.code).toBe("rate_limited");
    setClient(undefined);
  });
});

describe("public Developer API v1", () => {
  it("serves markets, real-price, price gaps (json and csv), hours and the spec, with no key", async () => {
    const m = await (await app.request("/api/v1/markets")).json();
    expect(m.data.find((s: any) => s.ticker === "AAPL")).toMatchObject({ consensus_price: "350.5000", badge: expect.any(String) });
    const rp = await (await app.request("/api/v1/real-price/nvda")).json();
    expect(rp.listings.find((l: any) => l.symbol === "NVDAon").outlier).toBe(true);
    expect(rp.listings.filter((l: any) => l.chosen)).toHaveLength(1);
    const gaps = await (await app.request("/api/v1/price-gaps")).json();
    expect(gaps.data.find((g: any) => g.ticker === "AAPL").max_gap_pct).toBe("0.29"); // 350 vs 351
    const csv = await (await app.request("/api/v1/price-gaps?format=csv")).text();
    expect(csv.split("\n")[0]).toBe("ticker,name,listings,low,high,max_gap_pct,badge");
    expect((await (await app.request("/api/v1/market-hours")).json()).status).toMatch(/open|closed/);
    expect((await (await app.request("/api/v1/openapi.json")).json()).openapi).toBe("3.1.0");
    const nf = await app.request("/api/v1/real-price/ZZZZ");
    expect(nf.status).toBe(404);
    expect((await nf.json()).error).toMatchObject({ code: "not_found", request_id: expect.any(String) });
  });
  it("returns a receipt with a verification block", async () => {
    const u = await makeUser();
    const p = await (await u.post("/trade/preview", { ticker: "AAPL", side: "buy", amountUsd: "10" })).json();
    const { receipt } = await (await u.post("/trade/demo", { previewId: p.previewId, response: u.pk.assert(p.approve.challenge) })).json();
    const r = await (await app.request(`/api/v1/receipts/${receipt.publicId}`)).json();
    expect(r.verification).toMatchObject({ fill_consistent: true, on_chain: null, mode: "demo" });
  });
});

describe("M-Pesa → PayPal onramp", () => {
  it("creates a PayPal onramp for the user's own wallet and reads its status", async () => {
    const u = await makeUser();
    const res = await u.post("/fund/ramps", { amountUsd: "10" });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: expect.any(String), redirectUrl: "https://pay.example.com/r/1" });
    const call = gw.calls.find((c) => c.path === "/v1/gateway/ramps")!;
    expect(call.body).toEqual({ payment_method: "PAYPAL", direction: "onramp", amount: "10", channel: "web" });
    expect(call.onBehalfOf).toEqual(expect.any(String));
    const st = await (await u.get("/fund/ramps/7d0c8f8e-1b8a-4d36-9a52-6f2a1c1e0a11")).json();
    expect(st).toMatchObject({ status: "completed", usdc: "9.61", txHash: "5ramp" });
  });
  it("rejects bad amounts and shows True Markets' precondition message", async () => {
    const u = await makeUser();
    expect((await u.post("/fund/ramps", { amountUsd: "1" })).status).toBe(400);
    gw.rampError = "Verify your phone number first.";
    const res = await u.post("/fund/ramps", { amountUsd: "10" });
    expect(res.status).toBe(422);
    expect((await res.json()).error.message).toBe("Verify your phone number first.");
  });
});
