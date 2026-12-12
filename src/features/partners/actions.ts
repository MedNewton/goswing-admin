"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall, attempt } from "@/lib/api/client";
import type { ActionResult } from "@/features/events/types";

const ID = /^[\w-]{1,64}$/;
const fail = (code: string, message = ""): ActionResult<never> => ({ ok: false, code, message });

type Input = { venueId: string; eventId: string | null; startsAt: string; endsAt: string; expectedGuests: number | null; message: string };

/** Route 276: ask a venue to host (Idempotency-Key, so a double click sends one request). */
export async function createHostingRequestAction(input: Input, idempotencyKey: string): Promise<ActionResult<{ id: string }>> {
  if (!ID.test(input.venueId) || (input.eventId !== null && !ID.test(input.eventId))) return fail("validation_failed");
  const starts = new Date(input.startsAt);
  const ends = new Date(input.endsAt);
  if (Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()) || ends <= starts) return fail("validation_failed");
  const guests = input.expectedGuests !== null && Number.isFinite(input.expectedGuests) ? Math.max(1, Math.min(100000, Math.round(input.expectedGuests))) : null;
  const msg = input.message.trim().slice(0, 1000);
  const r = await attempt(() =>
    adminApiCall<{ id: string }>("/v1/admin/hosting-requests", {
      method: "POST",
      body: { venueId: input.venueId, eventId: input.eventId, startsAt: starts.toISOString(), endsAt: ends.toISOString(), expectedGuests: guests, message: msg === "" ? null : msg },
      headers: { "Idempotency-Key": idempotencyKey.slice(0, 64) },
    }),
  );
  if (r.status === "missing") return fail("missing");
  if (r.status === "forbidden") return fail("forbidden");
  if (r.status === "notFound") return fail("not_found");
  if (r.status === "error") return fail(r.code, r.message);
  revalidatePath("/workspace/partners");
  if (input.eventId) revalidatePath(`/workspace/events/${input.eventId}`);
  return { ok: true, data: { id: r.data.id } };
}

/** Route 279: withdraw a pending request (the venue is told). */
export async function withdrawHostingRequestAction(id: string): Promise<ActionResult> {
  if (!ID.test(id)) return fail("not_found");
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/hosting-requests/${id}/withdraw`, { method: "POST" }));
  if (r.status === "missing") return fail("missing");
  if (r.status === "forbidden") return fail("forbidden");
  if (r.status === "notFound") return fail("not_found");
  if (r.status === "error") return fail(r.code, r.message);
  revalidatePath("/workspace/partners");
  revalidatePath("/workspace/events");
  return { ok: true, data: null };
}
