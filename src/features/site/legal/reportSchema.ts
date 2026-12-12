import { z } from "zod";
import { idempotencyField, localeField, optionalText, requiredText } from "../forms/result";

export const REPORT_CATEGORIES = [
  "illegal_content",
  "hate_discrimination",
  "harassment",
  "fraud_scam",
  "intellectual_property",
  "minors_at_risk",
  "personal_data",
  "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

/** DSA notice form on /legal/report (route 227). */
export const reportSchema = z
  .object({
    contentRef: requiredText(500),
    category: z.enum(REPORT_CATEGORIES, { errorMap: () => ({ message: "required" }) }),
    explanation: requiredText(5000),
    reporterName: optionalText(120),
    reporterEmail: z
      .string()
      .trim()
      .max(254, "tooLong")
      .optional()
      .transform((v) => (v === "" ? undefined : v))
      .refine((v) => v === undefined || z.string().email().safeParse(v).success, "email"),
    goodFaith: z.literal(true, { errorMap: () => ({ message: "required" }) }),
    locale: localeField,
    key: idempotencyField,
  })
  .superRefine((v, ctx) => {
    if (v.category === "intellectual_property" && !v.reporterEmail) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["reporterEmail"], message: "required" });
    }
  });
