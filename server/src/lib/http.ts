// Errors become { error: { code, message, requestId } } with the right status.
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export class AppError extends Error {
  constructor(public status: ContentfulStatusCode, public code: string, message: string, public tmRequestId?: string) {
    super(message);
  }
}

export function log(fields: Record<string, unknown>) {
  console.log(JSON.stringify({ t: new Date().toISOString(), ...fields }));
}

export function onError(err: Error, c: Context) {
  const requestId = c.get("requestId") as string;
  if (err instanceof AppError) {
    log({ level: "warn", requestId, route: c.req.path, status: err.status, code: err.code, tmRequestId: err.tmRequestId });
    return c.json({ error: { code: err.code, message: err.message, requestId } }, err.status);
  }
  log({ level: "error", requestId, route: c.req.path, status: 500, code: "internal", cause: err.name, message: err.message.slice(0, 200) });
  return c.json({ error: { code: "internal", message: "Something went wrong on our side. Try again.", requestId } }, 500);
}
