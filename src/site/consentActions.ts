"use server";

import { z } from "zod";
import { postPublic } from "@/features/site/forms/post";
import { CONSENT_POLICY_VERSION } from "./consent";

const schema = z.object({
  consentId: z.string().regex(/^[\w-]{8,64}$/),
  action: z.enum(["accept_all", "refuse_all", "custom"]),
  analytics: z.boolean(),
  marketing: z.boolean(),
  locale: z.enum(["fr", "en"]).catch("fr"),
});

/**
 * Optional proof-of-consent log (route 228, POST /v1/public/consents).
 * The banner works without it: a missing route or any error is ignored.
 */
export async function logConsent(input: unknown): Promise<void> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return;
  const { consentId, action, analytics, marketing, locale } = parsed.data;
  await postPublic<void>(
    "/v1/public/consents",
    { consentId, action, choices: { measurement: analytics, marketing }, policyVersion: CONSENT_POLICY_VERSION, locale },
    `consent-${consentId}-${action}-${Number(analytics)}${Number(marketing)}`.slice(0, 64),
  );
}
