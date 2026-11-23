// True Markets client: org token (cached, single-flight) and create-user. Never logs keys, tokens or payloads.
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { env } from "../env.js";
import { AppError, log } from "../lib/http.js";

type Key = { key_id: string; private_key: unknown };
let key: Key | undefined;
const loadKey = (): Key =>
  (key ??= JSON.parse(env.TM_ORG_KEY_JSON ?? readFileSync(resolve(import.meta.dirname, "../../..", env.TM_KEY_FILE), "utf8")));

let token: { value: string; org: string; expires: number } | undefined;
let minting: Promise<NonNullable<typeof token>> | undefined;

async function mint() {
  const k = loadKey();
  const ts = Math.floor(Date.now() / 1000);
  const signature = sign("sha256", Buffer.from(`${k.key_id}.${ts}`), {
    key: createPrivateKey({ key: k.private_key as never, format: "jwk" }), dsaEncoding: "ieee-p1363",
  }).toString("base64url");
  const res = await fetch(`${env.TM_API_BASE}/v1/auth/api-key/token`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ key_id: k.key_id, timestamp: ts, signature }),
  });
  if (!res.ok) throw new AppError(502, "wallet_failed", "We couldn't reach our wallet partner. Try again.");
  const j = (await res.json()) as { access_token: string; expires_in: string };
  const claims = JSON.parse(Buffer.from(j.access_token.split(".")[1], "base64url").toString());
  return { value: j.access_token, org: claims.tm.organization_id as string, expires: Date.parse(j.expires_in) };
}

export async function orgToken(force = false) {
  // Re-mint when under 5 minutes remain; the mint limit is 30/min per IP, so never per request.
  if (!force && token && token.expires - Date.now() > 5 * 60_000) return token;
  minting ??= mint().finally(() => (minting = undefined));
  return (token = await minting);
}

export type Passkey = { challenge: string; credential_id: string; client_data: string; attestation: string };
export type TmUser = { user_id: string; wallets: { address: string; chain_family: string }[] };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Creates (or finds) the True Markets user. Idempotent on external_ref_id, so 503s are retried with the same body. */
export async function createTmUser(externalRefId: string, passkey: Passkey, requestId: string, retryDelayMs = 2000): Promise<TmUser> {
  const body = JSON.stringify({ external_ref_id: externalRefId, passkey });
  for (let attempt = 1, reminted = false; ; attempt++) {
    const t = await orgToken();
    const res = await fetch(`${env.TM_API_BASE}/v1/account/organizations/${t.org}/users`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${t.value}`, "x-request-id": requestId },
      body,
    });
    const tmRequestId = res.headers.get("x-request-id") ?? undefined;
    if (res.status === 200 || res.status === 201) {
      const user = (await res.json()) as TmUser;
      if (user.wallets.length) return user;
      // Wallet step unfinished: re-send the same body.
    } else if (res.status === 401 && !reminted) {
      reminted = true; await orgToken(true); continue;
    } else if (res.status === 422) {
      throw new AppError(503, "wallet_limit", "Sign-ups are paused for now. Join the waitlist.", tmRequestId);
    } else if (res.status !== 503) {
      const e = (await res.json().catch(() => ({}))) as { code?: string };
      log({ level: "warn", requestId, tmRequestId, tm: "create_user", status: res.status, code: e.code });
      throw new AppError(502, "wallet_failed", "We couldn't create your wallet. Try again.", tmRequestId);
    }
    if (attempt >= 5) throw new AppError(503, "wallet_busy", "Our wallet partner is busy. Try again in a minute.", tmRequestId);
    await sleep(retryDelayMs);
  }
}
