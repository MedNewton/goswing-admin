"use server";

import { z } from "zod";
import { postPublic, toFormResult } from "../forms/post";
import { idempotencyField, localeField, toE164, type FormResult } from "../forms/result";

const schema = z.object({
  phone: z.string().trim().min(1, "required").max(30, "phone"),
  locale: localeField,
  key: idempotencyField,
});

/** "Get the link by text" (route 224, POST /v1/public/app-links/sms). */
export async function sendAppLinkSms(input: unknown): Promise<FormResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", fieldErrors: { phone: "phone" } };
  const phone = toE164(parsed.data.phone);
  if (!phone) return { ok: false, reason: "invalid", fieldErrors: { phone: "phone" } };
  const r = await postPublic<{ status: string }>("/v1/public/app-links/sms", { phone, locale: parsed.data.locale }, parsed.data.key);
  if (r.status === "error" && r.code === "unsupported_country") return { ok: false, reason: "invalid", fieldErrors: { phone: "country" } };
  if (r.status === "error" && r.code === "validation_failed") return { ok: false, reason: "invalid", fieldErrors: { phone: "phone" } };
  return toFormResult(r);
}
