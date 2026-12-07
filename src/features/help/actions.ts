"use server";

import { z } from "zod";
import { adminApiCall, anonApiCall, attempt } from "@/lib/api/client";
import { getLocale } from "@/i18n/server";
import { getWorkspace } from "@/workspace/context";
import { fail, toResult } from "@/features/team/result";
import type { ActionResult } from "@/features/team/types";
import { SUPPORT_TOPICS, type SupportTopic } from "./content";

/** Route 226 has no partner topics: map them to the closest public ones. */
const PUBLIC_TOPIC: Record<SupportTopic, string> = {
  tickets_bookings: "tickets_bookings",
  payments_payouts: "payments_refunds",
  door_checkin: "partner_question",
  my_account: "my_account",
  other: "partner_question",
};

const schema = z.object({
  topic: z.enum(SUPPORT_TOPICS),
  message: z.string().trim().min(1).max(5000),
  diagnostics: z.string().max(500).optional(),
  idempotencyKey: z.string().uuid(),
});

/**
 * Contact support from the Help center.
 * Route 255 (partner support request) first; route 226 (public support form, audience "partners") while 255 is not deployed.
 */
export async function sendSupportRequestAction(input: z.input<typeof schema>): Promise<ActionResult<{ reference: string | null }>> {
  const ws = await getWorkspace();
  if (!ws) return fail("unauthenticated");
  const p = schema.safeParse(input);
  if (!p.success) return fail("validation_failed");
  const { topic, diagnostics, idempotencyKey } = p.data;
  const message = diagnostics ? `${p.data.message}\n\n---\n${diagnostics}` : p.data.message;
  const locale = await getLocale();

  const r = await attempt(() =>
    adminApiCall<{ reference?: string }>("/v1/admin/support-requests", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: { topic, message, locale },
    }),
  );
  if (r.status !== "missing") return toResult(r, (d) => ({ reference: d.reference ?? null }));

  const email = ws.user.email;
  if (!email) return fail("missing");
  const pub = await attempt(() =>
    anonApiCall<{ reference?: string }>("/v1/public/support-requests", {
      method: "POST",
      revalidate: undefined,
      headers: { "Idempotency-Key": idempotencyKey },
      body: { email, topic: PUBLIC_TOPIC[topic], message: ws.partner ? `[${ws.partner.name}] ${message}` : message, audience: "partners", locale },
    }),
  );
  return toResult(pub, (d) => ({ reference: d.reference ?? null }));
}
