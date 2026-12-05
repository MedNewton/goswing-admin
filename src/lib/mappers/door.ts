// Phase 4 § L.9: door check-in, payment collection and guest list.

import type {
  ApiCheckinResponse,
  ApiDoorReservation,
  ApiDoorTicket,
  ApiGuest,
} from "@/lib/api/types";
import type {
  CheckinOutcome,
  DoorPaymentStatus,
  DoorReservation,
  DoorTicket,
  Guest,
} from "@/types";

export function normalizePaymentStatus(status: unknown): DoorPaymentStatus {
  if (typeof status !== "string") return "unknown";
  const lower = status.toLowerCase();
  if (lower === "paid") return "paid";
  if (lower === "unpaid" || lower === "due" || lower === "pending") return "unpaid";
  if (lower === "free") return "free";
  if (lower === "refunded") return "refunded";
  return "unknown";
}

export function mapDoorTicket(raw: ApiDoorTicket | null | undefined): DoorTicket {
  return {
    id: raw?.id ?? null,
    ticketCode: raw?.ticketCode ?? null,
    ticketTypeName: raw?.ticketTypeName ?? null,
    holderName: raw?.holderName ?? null,
    paymentStatus: normalizePaymentStatus(raw?.paymentStatus),
    chargedPriceCents:
      typeof raw?.chargedPriceCents === "number" ? raw.chargedPriceCents : null,
    currency: raw?.currency?.trim() ?? null,
    checkedInAt: raw?.checkedInAt ?? null,
  };
}

function mapDoorReservation(
  raw: ApiDoorReservation | null | undefined,
): DoorReservation | null {
  if (!raw) return null;
  return {
    id: raw.id ?? null,
    bookingRef: raw.bookingRef ?? null,
    ticketsTotal: typeof raw.ticketsTotal === "number" ? raw.ticketsTotal : null,
    ticketsCheckedIn:
      typeof raw.ticketsCheckedIn === "number" ? raw.ticketsCheckedIn : null,
  };
}

/**
 * Map route 182's response. Route 184 answers "with the § L.9 ticket shape",
 * which may be the whole check-in envelope or the bare ticket: both work.
 */
export function mapCheckinResponse(raw: unknown): CheckinOutcome {
  const obj = (raw && typeof raw === "object" ? raw : {}) as ApiCheckinResponse &
    ApiDoorTicket;
  const hasEnvelope = "ticket" in obj || "result" in obj;
  const ticket = mapDoorTicket(hasEnvelope ? obj.ticket : obj);
  const result: CheckinOutcome["result"] =
    obj.result === "payment_due"
      ? "payment_due"
      : obj.result === "checked_in" || ticket.checkedInAt
        ? "checked_in"
        : "payment_due";
  return {
    result,
    ticket,
    reservation: mapDoorReservation(hasEnvelope ? obj.reservation : null),
    checkinId: (hasEnvelope ? obj.checkinId : null) ?? null,
  };
}

export function mapGuest(raw: ApiGuest): Guest {
  return {
    ticketId: raw.ticketId ?? raw.id ?? null,
    ticketCode: raw.ticketCode ?? null,
    holderName: raw.holderName ?? null,
    ticketTypeName: raw.ticketTypeName ?? null,
    paymentStatus: normalizePaymentStatus(raw.paymentStatus),
    checkedInAt: raw.checkedInAt ?? null,
    checkinId: raw.checkinId ?? null,
    chargedPriceCents:
      typeof raw.chargedPriceCents === "number" ? raw.chargedPriceCents : null,
    currency: raw.currency?.trim() ?? null,
    bookingRef: raw.bookingRef ?? null,
  };
}

/** Pull a string out of an error's `details` payload (e.g. `checkedInAt`). */
export function readDetail(details: unknown, ...keys: string[]): string | null {
  if (!details || typeof details !== "object") return null;
  const record = details as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value) return value;
  }
  for (const nested of ["ticket", "event"]) {
    const inner = record[nested];
    if (inner && typeof inner === "object") {
      const found = readDetail(inner, ...keys);
      if (found) return found;
    }
  }
  return null;
}
