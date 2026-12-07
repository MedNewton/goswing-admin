import { z } from "zod";
import { emailField, idempotencyField, localeField, optionalText, requiredText, toE164 } from "../forms/result";

export const PARTNER_TYPES = ["venue", "organizer", "other"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];
export const EVENTS_PER_MONTH = ["1-4", "5-10", "11-30", "30+"] as const;
export type EventsPerMonth = (typeof EVENTS_PER_MONTH)[number];

/** Talk to sales (route 225, POST /v1/public/sales-leads). Shared by the client check and the server action. */
export const salesSchema = z.object({
  partnerType: z.enum(PARTNER_TYPES, { errorMap: () => ({ message: "required" }) }),
  firstName: requiredText(80),
  lastName: requiredText(80),
  email: emailField,
  phone: z
    .string()
    .trim()
    .max(30, "phone")
    .optional()
    .transform((v) => (v === "" ? undefined : v))
    .refine((v) => v === undefined || toE164(v) !== null, "phone")
    .transform((v) => (v ? (toE164(v) ?? undefined) : undefined)),
  organizationName: requiredText(120),
  city: requiredText(80),
  eventsPerMonth: z.enum(EVENTS_PER_MONTH, { errorMap: () => ({ message: "required" }) }),
  message: optionalText(5000),
  locale: localeField,
  source: z.enum(["talk-to-sales", "partner-page", "create-event"]).catch("talk-to-sales"),
  key: idempotencyField,
});

export type SalesInput = z.input<typeof salesSchema>;
