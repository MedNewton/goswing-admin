"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminApiCall, isApiError } from "@/lib/api/client";
import { failure, ID_RE, run } from "@/features/bookings/server";
import type { ActionResult } from "@/features/bookings/types";
import { loadDoorGuests } from "./server";
import { DOOR_STATUSES, type DoorGuestPage, type DoorStatus } from "./types";

const id = z.string().regex(ID_RE);
const bad = { ok: false as const, code: "validation_failed", message: "" };
const idem = () => ({ "Idempotency-Key": randomUUID() });

function refresh() {
  revalidatePath("/workspace/door");
  revalidatePath("/workspace/bookings");
}

const moreSchema = z.object({
  eventId: z.union([id, z.literal("tonight")]),
  q: z.string().max(100),
  status: z.enum(DOOR_STATUSES as [DoorStatus, ...DoorStatus[]]),
  cursor: z.string().min(1).max(500),
});

/** Next page of the guest list ("Show more"). */
export async function moreGuests(input: z.input<typeof moreSchema>): Promise<ActionResult<DoorGuestPage>> {
  const p = moreSchema.safeParse(input);
  if (!p.success) return bad;
  const r = await loadDoorGuests(p.data);
  if (r.status === "ok") return { ok: true, data: r.data };
  if (r.status === "error") return { ok: false, code: r.code, message: r.message };
  return { ok: false, code: r.status, message: "" };
}

export type CodeCheckin =
  | { result: "checked_in" | "payment_due"; holderName: string | null; ticketTypeName: string | null; dueCents: number | null; currency: string | null; ticketId: string | null }
  | { result: "banned"; holderName: string | null; until: string | null; reasonLabel: string | null };

const codeSchema = z.object({ eventId: id, ticketCode: z.string().trim().min(3).max(64) });

/** Manual check-in by ticket code typed at the door (route 182, `method: manual`). */
export async function checkInByCode(input: z.input<typeof codeSchema>): Promise<ActionResult<CodeCheckin>> {
  const p = codeSchema.safeParse(input);
  if (!p.success) return bad;
  type Raw = {
    result?: string;
    ticket?: { id?: string | null; holderName?: string | null; ticketTypeName?: string | null; dueCents?: number | null; chargedPriceCents?: number | null; currency?: string | null } | null;
    ban?: { until?: string | null; reasonLabel?: string | null } | null;
  };
  try {
    const res = await adminApiCall<Raw>("/v1/admin/checkins", { method: "POST", body: { eventId: p.data.eventId, ticketCode: p.data.ticketCode, method: "manual" }, headers: idem() });
    refresh();
    const tk = res.ticket ?? {};
    if (res.result === "banned") return { ok: true, data: { result: "banned", holderName: tk.holderName ?? null, until: res.ban?.until ?? null, reasonLabel: res.ban?.reasonLabel ?? null } };
    return {
      ok: true,
      data: {
        result: res.result === "payment_due" ? "payment_due" : "checked_in",
        holderName: tk.holderName ?? null,
        ticketTypeName: tk.ticketTypeName ?? null,
        dueCents: tk.dueCents ?? tk.chargedPriceCents ?? null,
        currency: tk.currency?.trim() ?? null,
        ticketId: tk.id ?? null,
      },
    };
  } catch (err) {
    if (isApiError(err) && err.status === 404) return { ok: false, code: "not_found", message: "" };
    if (isApiError(err) && err.status === 410) return { ok: false, code: "released", message: "" };
    if (isApiError(err) && (err.code === "already_checked_in" || err.status === 409)) return { ok: false, code: "already_checked_in", message: "" };
    return failure(err);
  }
}

/** Undo a check-in (route 183). */
export async function undoCheckin(checkinId: string): Promise<ActionResult> {
  if (!id.safeParse(checkinId).success) return bad;
  const r = await run(() => adminApiCall(`/v1/admin/checkins/${checkinId}`, { method: "DELETE" }));
  if (r.ok) refresh();
  return r.ok ? { ok: true, data: null } : r;
}

const collectSchema = z.object({
  ticketId: id,
  method: z.enum(["cash", "card_terminal"]),
  amountCents: z.number().int().min(0).max(1_000_000),
  checkInAfterPayment: z.boolean(),
});

/** Record a payment taken at the door (route 184). */
export async function collectPayment(input: z.input<typeof collectSchema>): Promise<ActionResult> {
  const p = collectSchema.safeParse(input);
  if (!p.success) return bad;
  const { ticketId, ...body } = p.data;
  const r = await run(() => adminApiCall(`/v1/admin/tickets/${ticketId}/collect-payment`, { method: "POST", body, headers: idem() }));
  if (r.ok) refresh();
  return r.ok ? { ok: true, data: null } : r;
}

const cashSchema = z.object({
  eventId: id,
  counts: z.array(z.object({ staffUserId: id, countedCents: z.number().int().min(0).max(100_000_000) })).min(1).max(50),
  note: z.string().trim().max(500).nullable(),
});

/** "Mark cash as counted" (route 320). */
export async function saveCashCounts(input: z.input<typeof cashSchema>): Promise<ActionResult<{ gaps: number }>> {
  const p = cashSchema.safeParse(input);
  if (!p.success) return bad;
  const r = await run(() =>
    adminApiCall<{ items?: { gapCents?: number }[] }>(`/v1/admin/events/${p.data.eventId}/door-cash-counts`, {
      method: "PUT",
      body: { counts: p.data.counts, note: p.data.note === "" ? null : p.data.note },
    }),
  );
  if (r.ok) refresh();
  return r.ok ? { ok: true, data: { gaps: (r.data.items ?? []).filter((x) => (x.gapCents ?? 0) !== 0).length } } : r;
}
