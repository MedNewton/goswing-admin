"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminApiCall, isApiError, isMissingRoute } from "@/lib/api/client";
import { failure, ID_RE, loadTicketTypes, run } from "./server";
import type { ActionResult, TicketTypeOption } from "./types";

const id = z.string().regex(ID_RE);
const bad = { ok: false as const, code: "validation_failed", message: "" };
const idem = () => ({ "Idempotency-Key": randomUUID() });

function refresh(orderId?: string) {
  revalidatePath("/workspace/bookings");
  if (orderId) revalidatePath(`/workspace/bookings/${orderId}`);
  revalidatePath("/workspace/door");
  revalidatePath("/workspace");
}

/** Approve a booking waiting for manual approval (route 92). */
export async function approveBooking(orderId: string): Promise<ActionResult> {
  if (!id.safeParse(orderId).success) return bad;
  const r = await run(() => adminApiCall(`/v1/admin/orders/${orderId}/status`, { method: "POST", body: { status: "confirmed" }, headers: idem() }));
  if (r.ok) refresh(orderId);
  return r.ok ? { ok: true, data: null } : r;
}

const declineSchema = z.object({
  reason: z.enum(["event_full", "guest_list_closed", "group_too_large", "other"]),
  message: z.string().trim().max(500).nullable(),
});

/** Decline a pending booking (route 312). */
export async function declineBooking(orderId: string, input: z.input<typeof declineSchema>): Promise<ActionResult> {
  const p = declineSchema.safeParse(input);
  if (!id.safeParse(orderId).success || !p.success) return bad;
  const r = await run(() => adminApiCall(`/v1/admin/orders/${orderId}/decline`, { method: "POST", body: { reason: p.data.reason, message: p.data.message === "" ? null : p.data.message }, headers: idem() }));
  if (r.ok) refresh(orderId);
  return r.ok ? { ok: true, data: null } : r;
}

const cancelSchema = z.object({
  reason: z.enum(["guest_request", "event_changed", "duplicate", "other"]),
  note: z.string().trim().max(500).nullable(),
  notifyGuest: z.boolean(),
});

/**
 * Cancel a booking (route 313, `kind: full`). In test mode the server voids
 * the tickets and puts the seats back: no money moves (§ A.9).
 */
export async function cancelBooking(orderId: string, input: z.input<typeof cancelSchema>): Promise<ActionResult> {
  const p = cancelSchema.safeParse(input);
  if (!id.safeParse(orderId).success || !p.success) return bad;
  const r = await run(() =>
    adminApiCall(`/v1/admin/orders/${orderId}/refunds`, {
      method: "POST",
      body: { kind: "full", ticketIds: [], amountCents: null, reason: p.data.reason, note: p.data.note === "" ? null : p.data.note, notifyGuest: p.data.notifyGuest },
      headers: idem(),
    }),
  );
  if (r.ok) refresh(orderId);
  return r.ok ? { ok: true, data: null } : r;
}

/** Resend the tickets by email (route 314). */
export async function resendTickets(orderId: string): Promise<ActionResult<{ sentTo: string[] }>> {
  if (!id.safeParse(orderId).success) return bad;
  const r = await run(() => adminApiCall<{ sentTo?: string[] } | undefined>(`/v1/admin/orders/${orderId}/resend-tickets`, { method: "POST", body: {}, headers: idem() }));
  if (r.ok) refresh(orderId);
  return r.ok ? { ok: true, data: { sentTo: r.data?.sentTo ?? [] } } : r;
}

export type CheckinItemResult = { ticketId: string; result: "checked_in" | "payment_due" | "banned" | "error"; code: string | null };

const checkinSchema = z.object({
  eventId: id,
  ticketIds: z.array(id).min(1).max(20),
  conditionChecked: z.boolean(),
});

/**
 * Check in one or more tickets by name (route 315, batch). While 315 is not
 * deployed, falls back to one route 182 call per ticket.
 */
export async function checkInTickets(input: z.input<typeof checkinSchema>): Promise<ActionResult<CheckinItemResult[]>> {
  const p = checkinSchema.safeParse(input);
  if (!p.success) return bad;
  const { eventId, ticketIds, conditionChecked } = p.data;
  try {
    const res = await adminApiCall<{ results?: { ticketId: string; result?: string; error?: { code?: string } | null }[] }>("/v1/admin/checkins/batch", {
      method: "POST",
      body: { eventId, ticketIds, conditionChecked, method: "name" },
      headers: idem(),
    });
    refresh();
    return {
      ok: true,
      data: (res.results ?? []).map((x) => ({
        ticketId: x.ticketId,
        result: x.result === "checked_in" || x.result === "payment_due" || x.result === "banned" ? x.result : "error",
        code: x.error?.code ?? null,
      })),
    };
  } catch (err) {
    if (!isMissingRoute(err)) return failure(err);
  }
  const out: CheckinItemResult[] = [];
  for (const ticketId of ticketIds) {
    try {
      const res = await adminApiCall<{ result?: string }>("/v1/admin/checkins", { method: "POST", body: { eventId, ticketId, method: "name" }, headers: idem() });
      out.push({ ticketId, result: res.result === "payment_due" ? "payment_due" : res.result === "banned" ? "banned" : "checked_in", code: null });
    } catch (err) {
      out.push({ ticketId, result: "error", code: isApiError(err) ? err.code : "network" });
    }
  }
  refresh();
  return { ok: true, data: out };
}

/** Tiers of one event, for the "Add a booking" modal (route 76). */
export async function ticketTypesFor(eventId: string): Promise<ActionResult<{ tiers: TicketTypeOption[]; payAtVenueEnabled: boolean }>> {
  if (!id.safeParse(eventId).success) return bad;
  const r = await loadTicketTypes(eventId);
  if (r.status === "ok") return { ok: true, data: r.data };
  if (r.status === "missing") return { ok: false, code: "missing", message: "" };
  if (r.status === "error" || r.status === "forbidden") return { ok: false, code: r.code, message: r.status === "error" ? r.message : "" };
  return { ok: false, code: "not_found", message: "" };
}

const addSchema = z
  .object({
    eventId: id,
    ticketTypeId: id,
    option: z.enum(["single", "duo", "student", "groupPack"]),
    quantity: z.number().int().min(1).max(6),
    guest: z.object({
      name: z.string().trim().min(1).max(80),
      email: z.string().trim().email().max(200).nullable(),
      phone: z.string().trim().max(40).nullable(),
    }),
    // Test mode (§ A.9): no payment links.
    paymentMode: z.enum(["free", "payAtVenue"]),
    sendTicketEmail: z.boolean(),
  })
  .refine((v) => !v.sendTicketEmail || !!v.guest.email, { path: ["guest", "email"] });

/** Manual booking (route 311). */
export async function addBooking(input: z.input<typeof addSchema>): Promise<ActionResult<{ id: string }>> {
  const p = addSchema.safeParse(input);
  if (!p.success) return bad;
  const body = { ...p.data, option: p.data.paymentMode === "free" ? "comp" : p.data.option };
  const r = await run(() => adminApiCall<{ id: string }>("/v1/admin/orders", { method: "POST", body, headers: idem() }));
  if (r.ok) refresh();
  return r.ok ? { ok: true, data: { id: r.data.id } } : r;
}
