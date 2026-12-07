"use server";

import { postPublic, toFormResult } from "../forms/post";
import { fieldErrorsOf, type FormResult } from "../forms/result";
import { supportSchema } from "./schema";

/** Help "Still stuck?" form (route 226, POST /v1/public/support-requests). */
export async function sendSupportRequest(input: unknown): Promise<FormResult> {
  const parsed = supportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", fieldErrors: fieldErrorsOf(parsed.error) };
  const { key, ...body } = parsed.data;
  const r = await postPublic<{ reference?: string }>("/v1/public/support-requests", body, key);
  return toFormResult(r, (d) => d?.reference);
}
