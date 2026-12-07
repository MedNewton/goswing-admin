/**
 * Booking view models shared by the Bookings list, the booking detail, the
 * dashboard and the door page. Client-safe (no server imports).
 * Spec: Phase 5 § J (routes 90, 91, 310–315).
 */

export type DisplayStatus =
  | "declined"
  | "cancelled"
  | "refunded"
  | "refundRequested"
  | "pendingApproval"
  | "awaitingPayment"
  | "checkedIn"
  | "partlyCheckedIn"
  | "partlyRefunded"
  | "payAtVenue"
  | "confirmed";

export type BookingTab = "all" | "confirmed" | "checkedIn" | "payAtVenue" | "refunds" | "cancelled" | "pendingApproval";
export const BOOKING_TABS: BookingTab[] = ["all", "confirmed", "checkedIn", "payAtVenue", "refunds", "cancelled"];

export type BookingSort = "newest" | "oldest" | "amount_desc";

export type PaymentMethod = "card" | "apple_pay" | "google_pay" | "door_cash" | "door_card" | "payment_link" | "none" | "test";

export type TicketOption = "single" | "duo" | "student" | "groupPack" | "comp";

export type BookingItem = { ticketTypeName: string; quantity: number; option: TicketOption | null; lineTotalCents: number | null };

export type BookingRow = {
  id: string;
  ref: string;
  eventId: string;
  eventTitle: string;
  buyerName: string | null;
  buyerEmail: string | null;
  items: BookingItem[];
  totalCents: number;
  currency: string;
  orderedAt: string;
  status: DisplayStatus;
  ticketsTotal: number | null;
  ticketsCheckedIn: number | null;
  guestCount: number | null;
  isGroup: boolean;
  isComp: boolean;
  createdBy: "guest" | "staff" | null;
  paymentMethod: PaymentMethod | null;
  cardLastFour: string | null;
  paymentLinkSent: boolean;
};

export type BookingList = {
  rows: BookingRow[];
  total: number | null;
  nextCursor: string | null;
  /** Offset of the first row (for "Showing 1–25 of N"). */
  from: number;
};

export type BookingSummary = {
  bookings: number;
  ticketsIssued: number | null;
  ticketsCheckedIn: number | null;
  showUpRate: number | null;
  payAtVenueUnpaidTickets: number | null;
  groupBookings: number | null;
  avgGroupSize: number | null;
  tabCounts: Partial<Record<BookingTab, number>>;
};

export type AdminTicket = {
  id: string;
  ticketCode: string | null;
  ticketTypeName: string | null;
  option: TicketOption | null;
  holderName: string | null;
  holderEmail: string | null;
  chargedPriceCents: number | null;
  currency: string | null;
  paymentStatus: string | null;
  paidVia: "online" | "door" | null;
  doorMethod: "cash" | "card_terminal" | null;
  dueCents: number | null;
  checkedInAt: string | null;
  checkinId: string | null;
  checkedInBy: string | null;
  checkinMethod: "qr" | "name" | "manual" | null;
  cancelledAt: string | null;
};

export type TimelineEntry = { type: string; at: string; actorName: string | null; channel: string | null; detail: string | null };

export type BookingDetail = {
  id: string;
  ref: string;
  status: DisplayStatus;
  rawStatus: string;
  event: { id: string; title: string; startsAt: string | null; venueName: string | null; isPartnerVenue: boolean };
  buyer: { guestId: string | null; name: string | null; email: string | null; phoneMasked: string | null; visitCount: number | null; followsPartner: boolean };
  items: BookingItem[];
  /** null when the server does not return per-ticket data yet. */
  tickets: AdminTicket[] | null;
  ticketsTotal: number | null;
  ticketsCheckedIn: number | null;
  orderedAt: string;
  channel: string | null;
  source: string | null;
  payment: { method: PaymentMethod | null; cardLastFour: string | null; status: string | null };
  money: { subtotalCents: number | null; serviceFeeCents: number | null; refundedCents: number | null; totalCents: number; currency: string };
  timeline: TimelineEntry[];
};

export type EventOption = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  status: string;
  venueName: string | null;
  heroImageUrl: string | null;
  ticketsSold: number | null;
  capacity: number | null;
  checkedIn: number | null;
  displayStatus: string | null;
  payAtVenueEnabled: boolean;
  isGuestEvent: boolean;
  musicMode: string | null;
};

export type TicketTypeOption = {
  id: string;
  name: string;
  priceCents: number;
  currency: string;
  isFree: boolean;
  isOnSale: boolean | null;
  seatsAvailable: number | null;
  kind: string | null;
  duo: boolean;
  student: boolean;
  groupPackSize: number | null;
};

/** Result of every server action in the bookings / door / guests features. */
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; code: string; message: string };
