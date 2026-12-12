"use server";

import { postPublic, toFormResult } from "../forms/post";
import { fieldErrorsOf, type FormResult } from "../forms/result";
import { salesSchema } from "./schema";

/** Talk to sales form (route 225, POST /v1/public/sales-leads → 201 `{ leadId }`). */
export async function sendSalesLead(input: unknown): Promise<FormResult> {
  const parsed = salesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", fieldErrors: fieldErrorsOf(parsed.error) };
  const { key, ...body } = parsed.data;
  const r = await postPublic<{ leadId?: string }>("/v1/public/sales-leads", body, key);
  return toFormResult(r);
}
