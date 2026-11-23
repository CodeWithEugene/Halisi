// Every server error is { error: { code, message, requestId } } (UI/states.md). Network failures become code "network".
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public requestId?: string) { super(message); }
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, navigator.onLine ? "server" : "offline",
      navigator.onLine ? "Halisi can't reach its server. Try again in a moment." : "You're offline. Check your connection.");
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return data as T;
  const e = data?.error;
  if (e?.code) throw new ApiError(res.status, e.code, e.message, e.requestId);
  throw new ApiError(res.status, res.status >= 500 ? "server" : "unknown",
    res.status >= 500 ? "Halisi can't reach its server. Try again in a moment." : "Something went wrong. Try again.");
}

export type Wallet = { address: string; chain_family: string };
export type Me = { id: string; displayName: string | null; wallets: Wallet[]; mode: "practice" | "live"; createdAt: string };
