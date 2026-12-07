import type { AdminTicket } from "@/features/bookings/types";

/** Guest list filter chips of the door screen. */
export type DoorStatus = "all" | "in" | "no" | "due" | "gl" | "cancel";
export const DOOR_STATUSES: DoorStatus[] = ["all", "in", "no", "due", "gl", "cancel"];

export type DoorTab = "guests" | "log" | "stats" | "cash";
export const DOOR_TABS: DoorTab[] = ["guests", "log", "stats", "cash"];

export type DoorSummary = {
  /** false when built from route 77 (route 316 missing): only sold / checked in are known. */
  full: boolean;
  doorsOpenAt: string | null;
  isOpen: boolean;
  ticketsSold: number | null;
  capacity: number | null;
  checkedIn: number | null;
  unpaidTickets: number | null;
  dueCents: number | null;
  cancelledTickets: number | null;
  refundedCents: number | null;
  waitlistCount: number | null;
  currency: string;
};

export type DoorGuest = AdminTicket & {
  reservationId: string | null;
  bookingRef: string | null;
  buyerName: string | null;
  reservationTickets: number | null;
  reservationCheckedIn: number | null;
  flags: string[];
  validBefore: string | null;
  isGuestList: boolean;
  isBanned: boolean;
  guestId: string | null;
  eventId: string | null;
  eventTitle: string | null;
};

export type DoorCounts = Record<DoorStatus, number | null>;

export type DoorGuestPage = { items: DoorGuest[]; nextCursor: string | null; total: number | null; counts: DoorCounts | null };

export type ScanLogItem = {
  id: string;
  at: string;
  result: "valid" | "paid_at_door" | "already_checked_in" | "wrong_event" | "invalid" | "released" | "refunded" | "banned" | "undone";
  ticketCode: string | null;
  holderName: string | null;
  ticketTypeName: string | null;
  otherEventTitle: string | null;
  staffName: string | null;
  method: "qr" | "name" | "manual" | null;
};

export type DoorStats = {
  arrivals: { from: string; count: number }[];
  peak: { from: string; count: number } | null;
  byTicketType: { id: string; name: string; checkedIn: number; sold: number; capacity: number | null; soldOut: boolean }[];
  showUpRate: number | null;
};

export type DoorPayments = {
  byStaff: { userId: string; name: string; cardCents: number; cashCents: number; totalCents: number; counted: { countedCents: number; gapCents: number; countedBy: string | null } | null }[];
  totals: { cardCents: number; cashCents: number; totalCents: number };
  unpaidTickets: number | null;
  dueCents: number | null;
  currency: string;
};

export type EventCheckins = { eventId: string; title: string; startsAt: string | null; heroImageUrl: string | null; sold: number; checkedIn: number };
