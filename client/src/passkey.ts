// Passkey sign-in and wallet creation with native WebAuthn JSON helpers (webauthn-polyfills fills older browsers).
import "webauthn-polyfills";
import { WebauthnStamper } from "@turnkey/webauthn-stamper";
import { api, ApiError } from "./api";

export type PasskeyError = { code: string; message: string; requestId?: string };

const CLIENT_ERRORS: Record<string, PasskeyError> = {
  NotAllowedError: { code: "cancelled", message: "Cancelled. Try again when you're ready." },
  AbortError: { code: "cancelled", message: "Cancelled. Try again when you're ready." },
  InvalidStateError: { code: "exists", message: "This device already has a Halisi passkey. Sign in instead." },
  SecurityError: { code: "security", message: "Passkeys can't run on this address. Open Halisi from its own website." },
};

export const UNSUPPORTED: PasskeyError = {
  code: "unsupported",
  message: "This browser can't use passkeys. Try Chrome, Safari or Edge on a phone or laptop with a screen lock.",
};

export async function passkeysAvailable() {
  if (!window.PublicKeyCredential) return false;
  try {
    const caps = await PublicKeyCredential.getClientCapabilities();
    return caps.passkeyPlatformAuthenticator !== false || caps.hybridTransport === true;
  } catch { return true; }
}

const toError = (e: unknown): PasskeyError =>
  e instanceof ApiError ? { code: e.code, message: e.message, requestId: e.requestId }
  : CLIENT_ERRORS[(e as Error)?.name] ?? { code: "unknown", message: "Something went wrong. Try again." };

const signal = (rpId: string, credentialId: string) =>
  PublicKeyCredential.signalUnknownCredential?.({ rpId, credentialId }).catch(() => {});

export async function signIn(): Promise<PasskeyError | null> {
  try {
    const json = await api<PublicKeyCredentialRequestOptionsJSON>("/auth/login/options", {});
    const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(json);
    const cred = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential;
    const encoded = cred.toJSON();
    try {
      await api("/auth/login/verify", { response: encoded });
    } catch (e) {
      // Tell the passkey manager this passkey is gone so it stops offering it.
      if (e instanceof ApiError && e.status === 404) await signal(json.rpId!, encoded.id);
      throw e;
    }
    return null;
  } catch (e) { return toError(e); }
}

export async function createWallet(displayName: string): Promise<PasskeyError | null> {
  try {
    const json = await api<PublicKeyCredentialCreationOptionsJSON>("/auth/register/options", { displayName: displayName || undefined });
    const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(json);
    const cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential;
    const encoded = cred.toJSON();
    try {
      await api("/auth/register/verify", { response: encoded });
    } catch (e) {
      await signal(json.rp.id!, encoded.id); // the server kept nothing: drop the orphan passkey
      throw e;
    }
    return null;
  } catch (e) { return toError(e); }
}

/** Demo approval: one passkey prompt over the server's challenge for this exact preview. Returns the assertion JSON. */
export async function approve(options: PublicKeyCredentialRequestOptionsJSON) {
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(options);
  const cred = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential;
  return cred.toJSON();
}

/** Live approval: stamp each True Markets payload byte-exact, in order (one prompt each). Never logged. */
export async function stampPayloads(payloads: string[], credentialIds: string[] = []) {
  // Only this account's passkey: the device may also hold another Halisi account's, which the wallet would reject.
  const allowCredentials = credentialIds.map((id) => ({ type: "public-key" as const, id: Uint8Array.from(atob(id.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) }));
  const stamper = new WebauthnStamper({ rpId: location.hostname, userVerification: "required", allowCredentials });
  const out: string[] = [];
  for (const p of payloads) out.push((await stamper.stamp(p)).stampHeaderValue);
  return out;
}

export const passkeyMessage = (e: unknown) => toError(e);
