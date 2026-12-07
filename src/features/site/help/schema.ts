import { z } from "zod";
import { emailField, idempotencyField, localeField, requiredText } from "../forms/result";
import { SUPPORT_TOPICS } from "./faq";

/** Help contact form (route 226). Shared by the client check and the server action. */
export const supportSchema = z.object({
  email: emailField,
  topic: z.enum(SUPPORT_TOPICS, { errorMap: () => ({ message: "required" }) }),
  bookingRef: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((v) => (v === "" ? undefined : v))
    .refine((v) => v === undefined || /^GS-[A-Z0-9]{4,12}$/.test(v), "bookingRef"),
  message: requiredText(5000),
  audience: z.enum(["guests", "partners"]).catch("guests"),
  locale: localeField,
  key: idempotencyField,
});

export type SupportInput = z.input<typeof supportSchema>;
