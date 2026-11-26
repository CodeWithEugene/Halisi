import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Test env before the app loads: in-memory DB and a throwaway org key (never the real one).
const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
Object.assign(process.env, {
  NODE_ENV: "test", TM_API_BASE: "https://tm.test",
  TM_ORG_KEY_JSON: JSON.stringify({ key_id: "k1", private_key: privateKey.export({ format: "jwk" }) }),
});
const { app } = await import("../src/app.js");
const { ready } = await import("../src/db/client.js");
const { createTmUser } = await import("../src/gateway/tm.js");
beforeAll(() => ready);
afterEach(() => vi.unstubAllGlobals());

const ORIGIN = "http://localhost:4321";
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(`/api${path}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", origin: ORIGIN, ...headers } });

const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
function mockTm(createStatuses: number[]) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    calls.push(url);
    if (url.endsWith("/v1/auth/api-key/token"))
      return Response.json({ access_token: jwt({ tm: { organization_id: "org1" } }), expires_in: new Date(Date.now() + 3600e3).toISOString() });
    const status = createStatuses.shift() ?? 500;
    return Response.json(status < 300 ? { user_id: "u1", wallets: [{ address: "So1", chain_family: "solana" }] } : { code: "x" }, { status });
  }));
  return calls;
}
const passkey = { challenge: "c", credential_id: "i", client_data: "d", attestation: "a" };

describe("geo", () => {
  it("returns the IP country header, or null, and whether stocks are allowed there", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data: [{ asset_class: "stock", countries: [{ code: "US", name: "United States" }, { code: "TZ", name: "Tanzania" }] }] })));
    expect(await (await app.request("/api/geo", { headers: { "x-vercel-ip-country": "tz" } })).json()).toEqual({ country: "TZ", allowed: false });
    expect(await (await app.request("/api/geo", { headers: { "x-vercel-ip-country": "ke" } })).json()).toEqual({ country: "KE", allowed: true });
    expect(await (await app.request("/api/geo")).json()).toEqual({ country: null, allowed: true });
  });
});

describe("errors", () => {
  it("401 with code and requestId when signed out", async () => {
    const res = await app.request("/api/me");
    expect(res.status).toBe(401);
    const { error } = await res.json();
    expect(error.code).toBe("unauthenticated");
    expect(error.requestId).toMatch(/[0-9a-f-]{36}/);
  });
  it("blocks restricted countries at sign-up", async () => {
    const res = await post("/auth/register/options", {}, { "x-vercel-ip-country": "us" });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("country_restricted");
  });
  it("rejects verify without a live challenge", async () => {
    const res = await post("/auth/login/verify", { response: { id: "a", rawId: "a", type: "public-key", response: { clientDataJSON: "a", authenticatorData: "a", signature: "a" } } });
    expect((await res.json()).error.code).toBe("challenge_expired");
  });
  it("rejects bad bodies", async () => {
    const res = await post("/auth/login/verify", { response: "nope" });
    expect((await res.json()).error.code).toBe("bad_request");
  });
  it("rejects cross-origin posts", async () => {
    const res = await post("/auth/login/options", {}, { origin: "https://evil.test" });
    expect(res.status).toBe(403);
  });
  it("404s an unknown passkey after a real challenge round trip", async () => {
    const opts = await post("/auth/login/options", {});
    const cookie = opts.headers.get("set-cookie")!.split(";")[0];
    const res = await post("/auth/login/verify",
      { response: { id: "unknown", rawId: "unknown", type: "public-key", response: { clientDataJSON: "a", authenticatorData: "a", signature: "a" } } },
      { cookie });
    expect((await res.json()).error.code).toBe("unknown_credential");
  });
});

describe("createTmUser", () => {
  it("retries 503 with the same request, then returns wallets", async () => {
    const calls = mockTm([503, 201]);
    const user = await createTmUser("ref1", passkey, "req1", 0);
    expect(user.wallets[0].address).toBe("So1");
    expect(calls.filter((u) => u.endsWith("/organizations/org1/users"))).toHaveLength(2);
  });
  it("gives up after 5 busy answers", async () => {
    mockTm([503, 503, 503, 503, 503]);
    await expect(createTmUser("ref2", passkey, "req2", 0)).rejects.toMatchObject({ code: "wallet_busy" });
  });
  it("maps the org user limit", async () => {
    mockTm([422]);
    await expect(createTmUser("ref3", passkey, "req3", 0)).rejects.toMatchObject({ code: "wallet_limit", status: 503 });
  });
  it("maps other failures", async () => {
    mockTm([400]);
    await expect(createTmUser("ref4", passkey, "req4", 0)).rejects.toMatchObject({ code: "wallet_failed" });
  });
});
