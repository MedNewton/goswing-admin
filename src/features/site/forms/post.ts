import "server-only";
import { headers } from "next/headers";
import { anonApiCall, attempt, type Attempt } from "@/lib/api/client";
import type { FormResult } from "./result";

/** The visitor's IP, forwarded to Odoo in `X-Client-Ip` for rate limits (§ C.1). */
async function clientIp(): Promise<string | null> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
    const ip = forwarded ?? h.get("x-real-ip")?.trim();
    return ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
  } catch {
    return null;
  }
}

/**
 * Anonymous POST to a public form route (224–228): `X-Api-Key`,
 * `X-Client-Ip` and `Idempotency-Key`, wrapped in `attempt()` so a route
 * that is not deployed yet comes back as `missing`.
 */
export async function postPublic<T>(path: string, body: unknown, idempotencyKey: string): Promise<Attempt<T>> {
  const ip = await clientIp();
  return attempt(() =>
    anonApiCall<T>(path, {
      method: "POST",
      body,
      revalidate: undefined,
      timeoutMs: 15_000,
      headers: { "Idempotency-Key": idempotencyKey, ...(ip ? { "X-Client-Ip": ip } : {}) },
    }),
  );
}

/** Attempt → what the form shows. */
export function toFormResult<T>(r: Attempt<T>, reference?: (data: T) => string | undefined): FormResult {
  switch (r.status) {
    case "ok":
      return { ok: true, reference: reference?.(r.data) };
    case "error":
      if (r.code === "rate_limited" || r.code === "http_429") return { ok: false, reason: "rateLimited" };
      if (r.code === "validation_failed") return { ok: false, reason: "invalid", fieldErrors: {} };
      return { ok: false, reason: "unavailable" };
    default:
      return { ok: false, reason: "unavailable" };
  }
}
