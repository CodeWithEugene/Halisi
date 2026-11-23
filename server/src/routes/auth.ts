// Passkey sign-up and sign-in (UI/states.md §2.2). Sign-up also seats the user's True Markets wallets with the same passkey.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, getSignedCookie, setCookie, setSignedCookie } from "hono/cookie";
import { z } from "zod";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { db } from "../db/client.js";
import { env, isProd, origins } from "../env.js";
import { createTmUser } from "../gateway/tm.js";
import { AppError } from "../lib/http.js";

export type User = { id: string; tm_user_id: string; display_name: string | null; wallets: { address: string; chain_family: string }[]; mode: "practice" | "live"; created_at: string };
export type Env = { Variables: { requestId: string; user: User } };

const SECRET = env.SESSION_SECRET ?? randomBytes(32).toString("hex"); // dev: a fresh secret per run is fine
const SESSION = "halisi_session", CHALLENGE = "halisi_challenge";
const SESSION_DAYS = 30, CHALLENGE_SECONDS = 300;
const BLOCKED = new Set(["US", "GB"]); // shortcut: static list; read GET /v1/gateway/assets/restrictions once trading lands.

const b64 = z.string().regex(/^[A-Za-z0-9_-]+=*$/).max(4096);
const RegistrationBody = z.object({
  displayName: z.string().trim().max(40).optional(),
  response: z.object({
    id: b64, rawId: b64, type: z.literal("public-key"),
    response: z.object({ clientDataJSON: b64, attestationObject: b64, transports: z.array(z.string().max(20)).max(8).optional() }).loose(),
    clientExtensionResults: z.object({}).loose().default({}),
  }).loose(),
});
const AuthenticationBody = z.object({
  response: z.object({
    id: b64, rawId: b64, type: z.literal("public-key"),
    response: z.object({ clientDataJSON: b64, authenticatorData: b64, signature: b64, userHandle: b64.optional() }).loose(),
    clientExtensionResults: z.object({}).loose().default({}),
  }).loose(),
});

const unpad = (s: string) => s.replace(/=+$/, "");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const cookieOpts = { httpOnly: true, secure: isProd, sameSite: "Lax" as const, path: "/" };

async function parse<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const r = schema.safeParse(await c.req.json().catch(() => null));
  if (!r.success) throw new AppError(400, "bad_request", "Something went wrong. Try again.");
  return r.data;
}

type Pending = { challenge: string; kind: "reg" | "auth"; userId?: string; name?: string };
async function takeChallenge(c: Context, kind: Pending["kind"]): Promise<Pending> {
  const raw = await getSignedCookie(c, SECRET, CHALLENGE);
  deleteCookie(c, CHALLENGE, { path: "/" });
  const p = raw ? (JSON.parse(raw) as Pending) : undefined;
  if (!p || p.kind !== kind) throw new AppError(400, "challenge_expired", "That took too long. Try again.");
  return p;
}

async function startSession(c: Context, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.query("insert into sessions (id, user_id, expires_at) values ($1, $2, now() + $3::interval)", [hash(token), userId, `${SESSION_DAYS} days`]);
  setCookie(c, SESSION, token, { ...cookieOpts, maxAge: SESSION_DAYS * 86400 });
}

export async function currentUser(c: Context) {
  const token = getCookie(c, SESSION);
  if (!token) return undefined;
  const { rows } = await db.query<User>(
    `select u.id, u.tm_user_id, u.display_name, u.wallets, u.mode, u.created_at from sessions s join users u on u.id = s.user_id
     where s.id = $1 and s.expires_at > now()`, [hash(token)]);
  return rows[0];
}

export const AssertionBody = AuthenticationBody;

/** Practice approval: a WebAuthn assertion over a server-chosen challenge, signed by one of this user's passkeys. */
export async function verifyIntent(userId: string, challenge: string, response: z.infer<typeof AuthenticationBody>["response"]) {
  const { rows } = await db.query<{ id: string; public_key: string; counter: string; transports: string[] }>(
    "select * from credentials where id = $1 and user_id = $2", [unpad(response.id), userId]);
  const cred = rows[0];
  if (!cred) throw new AppError(400, "verification_failed", "That passkey isn't on this account.");
  const result = await verifyAuthenticationResponse({
    response: response as never, expectedChallenge: challenge, expectedOrigin: origins, expectedRPID: env.RP_ID,
    credential: { id: cred.id, publicKey: Buffer.from(cred.public_key, "base64url"), counter: Number(cred.counter), transports: cred.transports },
    requireUserVerification: true,
  }).catch(() => ({ verified: false as const, authenticationInfo: undefined }));
  if (!result.verified || !result.authenticationInfo) throw new AppError(400, "verification_failed", "We couldn't verify your passkey. Try again.");
  await db.query("update credentials set counter = $1 where id = $2", [result.authenticationInfo.newCounter, cred.id]);
}

/** Options for an approval prompt limited to this user's passkeys. */
export async function intentOptions(userId: string, challenge: string) {
  const { rows } = await db.query<{ id: string; transports: string[] }>("select id, transports from credentials where user_id = $1", [userId]);
  return generateAuthenticationOptions({
    rpID: env.RP_ID, userVerification: "required", timeout: CHALLENGE_SECONDS * 1000,
    challenge: Buffer.from(challenge, "base64url"),
    allowCredentials: rows.map((r) => ({ id: r.id, transports: r.transports as never })),
  });
}

/** Protected routes: 401 when signed out, else `c.var.user`. */
export async function requireUser(c: Context<Env>, next: () => Promise<void>) {
  const user = await currentUser(c);
  if (!user) throw new AppError(401, "unauthenticated", "Your session ended. Sign in again.");
  c.set("user", user);
  await next();
}

export function countryGate(c: Context) {
  const country = c.req.header("x-vercel-ip-country")?.toUpperCase();
  if (country && BLOCKED.has(country)) throw new AppError(403, "country_restricted", "Halisi isn't available in your country yet.");
  return country ?? null;
}

export const auth = new Hono<Env>()
  .post("/register/options", async (c) => {
    countryGate(c);
    const { displayName } = await parse(c, z.object({ displayName: z.string().trim().max(40).optional() }));
    const userId = randomUUID();
    const options = await generateRegistrationOptions({
      rpName: "Halisi", rpID: env.RP_ID,
      userID: new TextEncoder().encode(userId), userName: displayName || "Halisi wallet", userDisplayName: displayName || "Halisi wallet",
      attestationType: "none",
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      supportedAlgorithmIDs: [-7], // ES256 only: the passkey also signs wallet transactions at Turnkey
      timeout: CHALLENGE_SECONDS * 1000,
    });
    await setSignedCookie(c, CHALLENGE, JSON.stringify({ challenge: options.challenge, kind: "reg", userId, name: displayName }), SECRET,
      { ...cookieOpts, maxAge: CHALLENGE_SECONDS });
    return c.json(options);
  })
  .post("/register/verify", async (c) => {
    const country = countryGate(c);
    const { response } = await parse(c, RegistrationBody);
    const p = await takeChallenge(c, "reg");
    const result = await verifyRegistrationResponse({
      response: response as never, expectedChallenge: p.challenge, expectedOrigin: origins, expectedRPID: env.RP_ID,
      requireUserVerification: true, supportedAlgorithmIDs: [-7],
    }).catch(() => ({ verified: false as const }));
    if (!result.verified) throw new AppError(400, "verification_failed", "We couldn't verify your passkey. Try again.");

    const tm = await createTmUser(p.userId!, {
      challenge: unpad(p.challenge), credential_id: unpad(response.rawId),
      client_data: unpad(response.response.clientDataJSON), attestation: unpad(response.response.attestationObject),
    }, c.get("requestId"));

    const cred = result.registrationInfo.credential;
    await db.transaction(async (tx) => {
      await tx.query("insert into users (id, tm_user_id, display_name, country, wallets) values ($1, $2, $3, $4, $5)",
        [p.userId, tm.user_id, p.name ?? null, country, JSON.stringify(tm.wallets)]);
      await tx.query("insert into credentials (id, user_id, public_key, counter, transports) values ($1, $2, $3, $4, $5)",
        [cred.id, p.userId, Buffer.from(cred.publicKey).toString("base64url"), cred.counter, cred.transports ?? []]);
    });
    await startSession(c, p.userId!);
    return c.json({ ok: true, wallets: tm.wallets }, 201);
  })
  .post("/login/options", async (c) => {
    const options = await generateAuthenticationOptions({ rpID: env.RP_ID, userVerification: "required", timeout: CHALLENGE_SECONDS * 1000 });
    await setSignedCookie(c, CHALLENGE, JSON.stringify({ challenge: options.challenge, kind: "auth" }), SECRET, { ...cookieOpts, maxAge: CHALLENGE_SECONDS });
    return c.json(options);
  })
  .post("/login/verify", async (c) => {
    const { response } = await parse(c, AuthenticationBody);
    const p = await takeChallenge(c, "auth");
    const { rows } = await db.query<{ id: string; user_id: string; public_key: string; counter: string; transports: string[] }>(
      "select * from credentials where id = $1", [unpad(response.id)]);
    const cred = rows[0];
    if (!cred) throw new AppError(404, "unknown_credential", "We don't recognise that passkey. Create a wallet first.");
    const result = await verifyAuthenticationResponse({
      response: response as never, expectedChallenge: p.challenge, expectedOrigin: origins, expectedRPID: env.RP_ID,
      credential: { id: cred.id, publicKey: Buffer.from(cred.public_key, "base64url"), counter: Number(cred.counter), transports: cred.transports },
      requireUserVerification: true,
    }).catch(() => ({ verified: false as const, authenticationInfo: undefined }));
    if (!result.verified || !result.authenticationInfo) throw new AppError(400, "verification_failed", "We couldn't verify your passkey. Try again.");
    await db.query("update credentials set counter = $1 where id = $2", [result.authenticationInfo.newCounter, cred.id]);
    await startSession(c, cred.user_id);
    return c.json({ ok: true });
  })
  .post("/logout", async (c) => {
    const token = getCookie(c, SESSION);
    if (token) await db.query("delete from sessions where id = $1", [hash(token)]);
    deleteCookie(c, SESSION, { path: "/" });
    return c.json({ ok: true });
  });
