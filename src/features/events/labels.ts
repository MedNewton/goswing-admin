import type { TierKind } from "./types";

/** Ticket kind → key of the `wsEventForm` namespace (form picker and event view). */
export const KIND_KEY = {
  guest: "kGuest",
  timed: "kTimed",
  ga: "kGa",
  drink: "kDrink",
  table: "kTable",
  early: "kEarly",
  waves: "kWaves",
  day: "kDay",
  multi: "kMulti",
  vippass: "kVippass",
  custom: "kCustom",
} as const satisfies Record<TierKind, string>;

/** Booking status (route 90) → key of the `wsEvents` namespace. */
export function bookingStatusKey(status: string) {
  const s = status.toLowerCase();
  if (s === "checked_in" || s === "used") return "bkCheckedIn" as const;
  if (s.startsWith("pending") || s === "awaiting_approval") return "bkPending" as const;
  if (s === "cancelled" || s === "canceled" || s === "refunded" || s === "declined") return "bkCancelled" as const;
  if (s === "expired") return "bkExpired" as const;
  return "bkConfirmed" as const;
}

export const BOOKING_TONE = { bkCheckedIn: "brand", bkPending: "warning", bkCancelled: "danger", bkExpired: "neutral", bkConfirmed: "success" } as const;
