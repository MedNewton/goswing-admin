"use server";

// Phase 4 § L.9: door check-in (182), undo (183), collect payment (184) and
// guest list (185). Roles `admin` and `entrance_manager`.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminApiCall, isApiError } from "@/lib/api/client";
import {
  toActionFailure,
  validationFailure,
  type ActionFailure,
} from "@/lib/api/actionError";
import type { ApiCollectPaymentInput } from "@/lib/api/types";
import { getGuests, type GuestPage, type GuestStatusFilter } from "@/lib/data/door";
import { mapCheckinResponse, readDetail } from "@/lib/mappers/door";
import type { CheckinOutcome } from "@/types";

/** Why a scan was refused, with the details the door screen shows. */
export type CheckinRefusal = {
  success: false;
  kind:
    | "already_checked_in"
    | "wrong_event"
    | "not_found"
    | "released"
    | "forbidden"
    | "error";
  error: string;
  checkedInAt: string | null;
  otherEventTitle: string | null;
  holderName: string | null;
};

export type CheckinResult = { success: true; outcome: CheckinOutcome } | CheckinRefusal;

function refusal(err: unknown): CheckinRefusal {
  const base = {
    success: false as const,
    error: err instanceof Error ? err.message : "Check-in failed",
    checkedInAt: null,
    otherEventTitle: null,
    holderName: null,
  };
  if (!isApiError(err)) return { ...base, kind: "error" };
  const details = err.details;
  const holderName = readDetail(details, "holderName");
  if (err.code === "already_checked_in" || err.status === 409) {
    return {
      ...base,
      kind: "already_checked_in",
      checkedInAt: readDetail(details, "checkedInAt"),
      holderName,
    };
  }
  if (err.code === "wrong_event") {
    return {
      ...base,
      kind: "wrong_event",
      otherEventTitle: readDetail(details, "eventTitle", "title"),
      holderName,
    };
  }
  if (err.status === 404) return { ...base, kind: "not_found" };
  if (err.status === 410) return { ...base, kind: "released", holderName };
  if (err.status === 401 || err.status === 403) return { ...base, kind: "forbidden" };
  return { ...base, kind: "error" };
}

const checkinSchema = z
  .object({
    qrValue: z.string().trim().max(2000).optional(),
    ticketCode: z.string().trim().max(200).optional(),
  })
  .refine((v) => Boolean(v.qrValue) !== Boolean(v.ticketCode), {
    message: "Send a QR value or a ticket code",
  });

/** Route 182 — `{ eventId, qrValue }` (scan) or `{ eventId, ticketCode }` (manual). */
export async function checkInAction(
  eventId: string,
  input: { qrValue?: string; ticketCode?: string },
): Promise<CheckinResult> {
  const parsed = checkinSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      kind: "error",
      error: parsed.error.errors[0]?.message ?? "Invalid code",
      checkedInAt: null,
      otherEventTitle: null,
      holderName: null,
    };
  }
  try {
    const raw = await adminApiCall<unknown>("/v1/admin/checkins", {
      method: "POST",
      body: parsed.data.qrValue
        ? { eventId, qrValue: parsed.data.qrValue }
        : { eventId, ticketCode: parsed.data.ticketCode },
    });
    revalidatePath("/attendees");
    return { success: true, outcome: mapCheckinResponse(raw) };
  } catch (err) {
    console.error("[checkInAction]", err);
    return refusal(err);
  }
}

/** Route 183 → 204. */
export async function undoCheckinAction(
  checkinId: string,
): Promise<{ success: true } | ActionFailure> {
  try {
    await adminApiCall(`/v1/admin/checkins/${checkinId}`, { method: "DELETE" });
    revalidatePath("/attendees");
    return { success: true };
  } catch (err) {
    console.error("[undoCheckinAction]", err);
    return toActionFailure(err, "Failed to undo the check-in");
  }
}

const collectSchema = z.object({
  method: z.enum(["cash", "card_terminal"]),
  amountCents: z.number().int().min(0, "Amount must be 0 or more"),
  checkInAfterPayment: z.boolean(),
});

export type CollectPaymentResult = { success: true; outcome: CheckinOutcome } | ActionFailure;

/** Route 184 — ticket becomes `paid` (`paidVia: "door"`), optionally checked in. */
export async function collectPaymentAction(
  ticketId: string,
  input: ApiCollectPaymentInput,
): Promise<CollectPaymentResult> {
  const parsed = collectSchema.safeParse(input);
  if (!parsed.success) {
    return validationFailure(parsed.error.errors[0]?.message ?? "Invalid payment");
  }
  try {
    const raw = await adminApiCall<unknown>(`/v1/admin/tickets/${ticketId}/collect-payment`, {
      method: "POST",
      body: parsed.data,
    });
    revalidatePath("/attendees");
    revalidatePath("/finance");
    return { success: true, outcome: mapCheckinResponse(raw) };
  } catch (err) {
    console.error("[collectPaymentAction]", err);
    return toActionFailure(err, "Failed to record the payment");
  }
}

export type GuestsResult = ({ success: true } & GuestPage) | ActionFailure;

/** Route 185 — search and filter the guest list. */
export async function listGuestsAction(
  eventId: string,
  opts: { q?: string; status?: GuestStatusFilter; cursor?: string | null },
): Promise<GuestsResult> {
  try {
    const page = await getGuests(eventId, opts);
    return { success: true, ...page };
  } catch (err) {
    console.error("[listGuestsAction]", err);
    return toActionFailure(err, "Failed to load guests");
  }
}
