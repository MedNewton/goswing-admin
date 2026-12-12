"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { anonApiCall, attempt } from "@/lib/api/client";

export type SmsResult = { ok: true } | { ok: false; code: "invalid_phone" | "missing" | "rate_limited" | "unsupported_country" | "error"; message: string };

/** "06 12 34 56 78" → "+33612345678"; "0044…" → "+44…". France is the default country. */
function toE164(input: string): string | null {
  let s = input.replace(/[\s().-]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  else if (/^0\d{9}$/.test(s)) s = `+33${s.slice(1)}`;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

/**
 * Route 224 — POST /v1/public/app-links/sms (§ C.7). The server builds the link
 * from the event slug; we never send a URL. Not deployed yet → `missing`.
 */
export async function sendAppLinkSms(input: { phone: string; locale: "fr" | "en"; eventSlug?: string; ticketTypeId?: string; quantity?: number }): Promise<SmsResult> {
  const phone = toE164(String(input.phone ?? ""));
  if (!phone) return { ok: false, code: "invalid_phone", message: "invalid_phone" };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  const body: Record<string, unknown> = { phone, locale: input.locale === "en" ? "en" : "fr" };
  if (input.eventSlug) {
    body.eventSlug = input.eventSlug;
    if (input.ticketTypeId) body.ticketTypeId = input.ticketTypeId;
    if (input.quantity && input.quantity > 0) body.quantity = Math.min(50, Math.floor(input.quantity));
  }

  const r = await attempt(() =>
    anonApiCall<unknown>("/v1/public/app-links/sms", {
      method: "POST",
      body,
      revalidate: undefined,
      timeoutMs: 10_000,
      headers: { "Idempotency-Key": randomUUID(), ...(/^[0-9a-fA-F:.]{3,45}$/.test(ip) ? { "X-Client-Ip": ip } : {}) },
    }),
  );
  if (r.status === "ok") return { ok: true };
  // Not deployed, or this server has no API key yet: the feature is simply not available.
  if (r.status === "missing" || (r.status === "error" && (r.code === "unauthenticated" || r.code === "invalid_api_key"))) {
    return { ok: false, code: "missing", message: "missing" };
  }
  if (r.status === "error" && r.code === "rate_limited") return { ok: false, code: "rate_limited", message: r.message };
  if (r.status === "error" && r.code === "unsupported_country") return { ok: false, code: "unsupported_country", message: r.message };
  if (r.status === "error" && r.code === "validation_failed") return { ok: false, code: "invalid_phone", message: r.message };
  return { ok: false, code: "error", message: r.status === "error" ? r.message : r.status };
}
