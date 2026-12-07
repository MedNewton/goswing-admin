"use server";

import { postPublic, toFormResult } from "../forms/post";
import { fieldErrorsOf, type FormResult } from "../forms/result";
import { reportSchema } from "./reportSchema";

/** DSA content report (route 227, POST /v1/public/content-reports). The reference comes from the server. */
export async function sendContentReport(input: unknown): Promise<FormResult> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid", fieldErrors: fieldErrorsOf(parsed.error) };
  const { key, ...body } = parsed.data;
  const r = await postPublic<{ reference?: string }>("/v1/public/content-reports", { ...body, reporterName: body.reporterName ?? null }, key);
  return toFormResult(r, (d) => d?.reference);
}
