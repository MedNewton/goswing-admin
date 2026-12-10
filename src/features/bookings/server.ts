import "server-only";

import { adminApiCall, attempt, isApiError, isMissingRoute, type Attempt } from "@/lib/api/client";
import { personName } from "@/workspace/names";
import type {
  ActionResult,
  AdminTicket,
  BookingDetail,
  BookingItem,
  BookingList,
  BookingRow,
  BookingSort,
  BookingSummary,
  BookingTab,
  DisplayStatus,
  EventOption,
  PaymentMethod,
  TicketOption,
  TicketTypeOption,
} from "./types";

/* ───────────────────────── helpers ───────────────────────── */

export const ID_RE = /^[\w-]{1,80}$/;

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bool = (v: unknown): boolean => v === true;

/** Turn any error into the `{ ok: false }` shape used by every action. */
export function failure(err: unknown): { ok: false; code: string; message: string } {
  if (isMissingRoute(err)) return { ok: false, code: "missing", message: "" };
  if (isApiError(err)) return { ok: false, code: err.code, message: err.message };
  if (err instanceof Error && "digest" in err) throw err;
  return { ok: false, code: "network", message: err instanceof Error ? err.message : String(err) };
}

export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    return failure(err);
  }
}

/** A short readable reference when the server has no `bookingRef` yet. */
export function shortRef(id: string) {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

/* ───────────────────────── raw shapes (loose on purpose) ───────────────────────── */

type RawItem = { ticketTypeName?: string | null; quantity?: number | null; lineTotalCents?: number | null; option?: string | null };

type RawOrder = {
  id: string;
  eventId?: string | null;
  eventTitle?: string | null;
  status?: string | null;
  displayStatus?: string | null;
  billing?: { firstName?: string | null; lastName?: string | null; email?: string | null } | null;
  totalAmountCents?: number | null;
  currency?: string | null;
  orderedAt?: string | null;
  items?: RawItem[] | null;
  bookingRef?: string | null;
  ticketsTotal?: number | null;
  ticketsCheckedIn?: number | null;
  guestCount?: number | null;
  isGroup?: boolean | null;
  createdBy?: string | null;
  isComp?: boolean | null;
  paymentMethod?: string | null;
  cardLastFour?: string | null;
  paymentLinkSent?: boolean | null;
};

type RawOrderPage = { items?: RawOrder[]; nextCursor?: string | null; hasMore?: boolean; total?: number };

const DISPLAY: DisplayStatus[] = ["declined", "cancelled", "refunded", "refundRequested", "pendingApproval", "awaitingPayment", "checkedIn", "partlyCheckedIn", "partlyRefunded", "payAtVenue", "confirmed"];
const OPTIONS: TicketOption[] = ["single", "duo", "student", "groupPack", "comp"];
const METHODS: PaymentMethod[] = ["card", "apple_pay", "google_pay", "door_cash", "door_card", "payment_link", "none", "test"];

/** Only used when the server does not send `displayStatus` yet (Phase 3 statuses). */
function displayStatusOf(raw: { displayStatus?: string | null; status?: string | null }): DisplayStatus {
  const d = raw.displayStatus;
  if (d && (DISPLAY as string[]).includes(d)) return d as DisplayStatus;
  switch ((raw.status ?? "").toLowerCase()) {
    case "declined":
      return "declined";
    case "cancelled":
    case "canceled":
    case "expired":
      return "cancelled";
    case "refunded":
      return "refunded";
    case "pending":
      return "pendingApproval";
    case "awaitingpayment":
      return "awaitingPayment";
    case "checkedin":
      return "checkedIn";
    default:
      return "confirmed";
  }
}

function mapItems(items: RawItem[] | null | undefined): BookingItem[] {
  return (items ?? []).map((i) => ({
    ticketTypeName: str(i.ticketTypeName) ?? "—",
    quantity: num(i.quantity) ?? 1,
    option: i.option && (OPTIONS as string[]).includes(i.option) ? (i.option as TicketOption) : null,
    lineTotalCents: num(i.lineTotalCents),
  }));
}

function method(v: unknown): PaymentMethod | null {
  return typeof v === "string" && (METHODS as string[]).includes(v) ? (v as PaymentMethod) : null;
}

export function mapOrder(o: RawOrder): BookingRow {
  const name = [o.billing?.firstName, o.billing?.lastName].filter((x): x is string => !!x && x.trim() !== "").join(" ");
  const items = mapItems(o.items);
  const qty = items.reduce((s, i) => s + i.quantity, 0);
  return {
    id: o.id,
    ref: str(o.bookingRef) ?? shortRef(o.id),
    eventId: o.eventId ?? "",
    eventTitle: str(o.eventTitle) ?? "—",
    buyerName: name === "" ? null : name,
    buyerEmail: str(o.billing?.email),
    items,
    totalCents: num(o.totalAmountCents) ?? 0,
    currency: (o.currency ?? "EUR").trim() || "EUR",
    orderedAt: o.orderedAt ?? new Date(0).toISOString(),
    status: displayStatusOf(o),
    ticketsTotal: num(o.ticketsTotal) ?? (qty > 0 ? qty : null),
    ticketsCheckedIn: num(o.ticketsCheckedIn),
    guestCount: num(o.guestCount),
    isGroup: o.isGroup ?? (num(o.guestCount) ?? 0) > 1,
    isComp: bool(o.isComp),
    createdBy: o.createdBy === "guest" || o.createdBy === "staff" ? o.createdBy : null,
    paymentMethod: method(o.paymentMethod),
    cardLastFour: str(o.cardLastFour),
    paymentLinkSent: bool(o.paymentLinkSent),
  };
}

/* ───────────────────────── list (route 90) + summary (route 310) ───────────────────────── */

const TAB_STATUSES: Record<BookingTab, DisplayStatus[] | null> = {
  all: null,
  confirmed: ["confirmed", "partlyRefunded"],
  checkedIn: ["checkedIn", "partlyCheckedIn"],
  payAtVenue: ["payAtVenue"],
  refunds: ["refundRequested", "refunded", "partlyRefunded"],
  cancelled: ["cancelled", "declined"],
  pendingApproval: ["pendingApproval"],
};

const inTab = (r: BookingRow, tab: BookingTab) => (tab === "all" ? r.status !== "awaitingPayment" : (TAB_STATUSES[tab] ?? []).includes(r.status));

function fold(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export type BookingQuery = {
  q?: string;
  tab?: BookingTab;
  eventId?: string;
  /** A tier id, or "payAtVenue". */
  ticketType?: string;
  /** Name of that tier, for servers that ignore `ticketTypeIds`. */
  ticketTypeName?: string;
  sort?: BookingSort;
  cursor?: string;
  from?: number;
  limit?: number;
};

export type BookingsPage = { list: BookingList; summary: BookingSummary | null; local: boolean; exportRows?: BookingRow[] };

function sortRows(rows: BookingRow[], sort: BookingSort) {
  const s = [...rows];
  if (sort === "oldest") s.sort((a, b) => a.orderedAt.localeCompare(b.orderedAt));
  else if (sort === "amount_desc") s.sort((a, b) => b.totalCents - a.totalCents);
  else s.sort((a, b) => b.orderedAt.localeCompare(a.orderedAt));
  return s;
}

/** Summary computed from a full Phase 3 array, used only while route 310 is missing. */
function summaryFrom(all: BookingRow[]): BookingSummary {
  const since = Date.now() - 30 * 86400_000;
  const recent = all.filter((r) => new Date(r.orderedAt).getTime() >= since && r.status !== "awaitingPayment");
  const valid = recent.filter((r) => !["cancelled", "declined", "refunded"].includes(r.status));
  const qty = (r: BookingRow) => r.ticketsTotal ?? r.items.reduce((s, i) => s + i.quantity, 0);
  const groups = valid.filter((r) => (r.guestCount ?? qty(r)) > 1);
  const tabCounts: Partial<Record<BookingTab, number>> = {};
  for (const tab of Object.keys(TAB_STATUSES) as BookingTab[]) tabCounts[tab] = all.filter((r) => inTab(r, tab)).length;
  return {
    bookings: recent.length,
    ticketsIssued: valid.reduce((s, r) => s + qty(r), 0),
    ticketsCheckedIn: valid.filter((r) => r.status === "checkedIn").reduce((s, r) => s + qty(r), 0),
    showUpRate: null,
    payAtVenueUnpaidTickets: all.some((r) => r.status === "payAtVenue") ? valid.filter((r) => r.status === "payAtVenue").reduce((s, r) => s + qty(r), 0) : null,
    groupBookings: groups.length,
    avgGroupSize: groups.length ? Math.round((groups.reduce((s, r) => s + (r.guestCount ?? qty(r)), 0) / groups.length) * 10) / 10 : null,
    tabCounts,
  };
}

/**
 * Bookings list. Uses route 90's Phase 5 paging and filters when the server
 * has them (`total` / `nextCursor` in the answer). Older servers return the
 * full array: then search, tabs, sort and paging run here, on the server.
 */
export async function loadBookings(query: BookingQuery): Promise<Attempt<BookingsPage>> {
  const limit = query.limit ?? 25;
  const tab = query.tab ?? "all";
  const sort = query.sort ?? "newest";
  const res = await attempt(() =>
    adminApiCall<RawOrderPage>("/v1/admin/orders", {
      query: {
        q: query.q?.trim() ? query.q.trim() : undefined,
        tab,
        eventId: query.eventId,
        ticketTypeIds: query.ticketType,
        sort,
        limit,
        cursor: query.cursor,
      },
    }),
  );
  if (res.status !== "ok") return res;
  const page = res.data;
  const raw = Array.isArray(page.items) ? page.items : [];
  const paged = "total" in page || "nextCursor" in page;
  const from = query.from ?? 0;

  if (paged) {
    return {
      status: "ok",
      data: { list: { rows: raw.map(mapOrder), total: num(page.total), nextCursor: page.hasMore === false ? null : (page.nextCursor ?? null), from }, summary: null, local: false },
    };
  }

  // Phase 3 server: full array, filter here.
  let all = raw.map(mapOrder);
  if (query.eventId) all = all.filter((r) => r.eventId === query.eventId);
  if (query.ticketType === "payAtVenue") all = all.filter((r) => r.status === "payAtVenue");
  else if (query.ticketTypeName) {
    const n = fold(query.ticketTypeName);
    all = all.filter((r) => r.items.some((i) => fold(i.ticketTypeName) === n));
  }
  const q = fold(query.q?.trim() ?? "");
  if (q) all = all.filter((r) => fold([r.buyerName, r.buyerEmail, r.ref, r.id].filter(Boolean).join(" ")).includes(q));
  const summary = summaryFrom(all);
  const rows = sortRows(all.filter((r) => inTab(r, tab)), sort);
  return {
    status: "ok",
    data: { list: { rows: rows.slice(from, from + limit), total: rows.length, nextCursor: from + limit < rows.length ? String(from + limit) : null, from }, summary, local: true, exportRows: rows },
  };
}

type RawSummary = Partial<BookingSummary> & { bookings?: number; tabCounts?: Partial<Record<BookingTab, number>> };

/** Route 310: KPIs and tab counts. */
export async function loadBookingSummary(q: { eventId?: string; ticketType?: string }): Promise<Attempt<BookingSummary>> {
  const res = await attempt(() => adminApiCall<RawSummary>("/v1/admin/orders/summary", { query: { eventId: q.eventId, ticketTypeIds: q.ticketType } }));
  if (res.status !== "ok") return res;
  const s = res.data;
  return {
    status: "ok",
    data: {
      bookings: num(s.bookings) ?? 0,
      ticketsIssued: num(s.ticketsIssued),
      ticketsCheckedIn: num(s.ticketsCheckedIn),
      showUpRate: num(s.showUpRate),
      payAtVenueUnpaidTickets: num(s.payAtVenueUnpaidTickets),
      groupBookings: num(s.groupBookings),
      avgGroupSize: num(s.avgGroupSize),
      tabCounts: s.tabCounts ?? {},
    },
  };
}

/* ───────────────────────── detail (route 91) ───────────────────────── */

type RawTicket = {
  id?: string | null;
  ticketId?: string | null;
  ticketCode?: string | null;
  ticketTypeName?: string | null;
  option?: string | null;
  holderName?: string | null;
  holderEmail?: string | null;
  chargedPriceCents?: number | null;
  currency?: string | null;
  paymentStatus?: string | null;
  paidVia?: string | null;
  doorMethod?: string | null;
  dueCents?: number | null;
  checkedInAt?: string | null;
  checkinId?: string | null;
  checkedInBy?: { name?: string | null } | null;
  checkinMethod?: string | null;
  cancelledAt?: string | null;
};

export function mapTicket(t: RawTicket): AdminTicket {
  return {
    id: t.id ?? t.ticketId ?? "",
    ticketCode: str(t.ticketCode),
    ticketTypeName: str(t.ticketTypeName),
    option: t.option && (OPTIONS as string[]).includes(t.option) ? (t.option as TicketOption) : null,
    holderName: str(t.holderName),
    holderEmail: str(t.holderEmail),
    chargedPriceCents: num(t.chargedPriceCents),
    currency: str(t.currency)?.trim() ?? null,
    paymentStatus: str(t.paymentStatus)?.toLowerCase() ?? null,
    paidVia: t.paidVia === "online" || t.paidVia === "door" ? t.paidVia : null,
    doorMethod: t.doorMethod === "cash" || t.doorMethod === "card_terminal" ? t.doorMethod : null,
    dueCents: num(t.dueCents),
    checkedInAt: str(t.checkedInAt),
    checkinId: str(t.checkinId),
    checkedInBy: str(t.checkedInBy?.name),
    checkinMethod: t.checkinMethod === "qr" || t.checkinMethod === "name" || t.checkinMethod === "manual" ? t.checkinMethod : null,
    cancelledAt: str(t.cancelledAt),
  };
}

type RawDetail = RawOrder & {
  subtotalCents?: number | null;
  serviceFeeCents?: number | null;
  event?: { id?: string; title?: string; startsAt?: string | null; venueName?: string | null; isPartnerVenue?: boolean | null } | null;
  buyer?: { guestId?: string | null; name?: string | null; email?: string | null; phoneMasked?: string | null; visitCount?: number | null; followsPartner?: boolean | null } | null;
  tickets?: RawTicket[] | null;
  channel?: string | null;
  source?: string | null;
  payment?: { method?: string | null; cardLastFour?: string | null; status?: string | null } | null;
  money?: { subtotalCents?: number | null; serviceFeeCents?: number | null; refundedCents?: number | null; guestPaidCents?: number | null; currency?: string | null } | null;
  timeline?: { type?: string; at?: string; actorName?: string | null; channel?: string | null; detail?: string | null }[] | null;
};

export async function loadBooking(id: string): Promise<Attempt<BookingDetail>> {
  if (!ID_RE.test(id)) return { status: "notFound" };
  const res = await attempt(() => adminApiCall<RawDetail>(`/v1/admin/orders/${id}`));
  if (res.status !== "ok") return res;
  const d = res.data;
  const row = mapOrder(d);
  const tickets = Array.isArray(d.tickets) ? d.tickets.map(mapTicket) : null;
  const currency = (d.money?.currency ?? d.currency ?? "EUR").trim() || "EUR";
  return {
    status: "ok",
    data: {
      id: d.id,
      ref: row.ref,
      status: row.status,
      rawStatus: d.status ?? "",
      event: {
        id: d.event?.id ?? d.eventId ?? "",
        title: str(d.event?.title) ?? row.eventTitle,
        startsAt: str(d.event?.startsAt),
        venueName: str(d.event?.venueName),
        isPartnerVenue: bool(d.event?.isPartnerVenue),
      },
      buyer: {
        guestId: str(d.buyer?.guestId),
        name: str(d.buyer?.name) ?? row.buyerName,
        email: str(d.buyer?.email) ?? row.buyerEmail,
        phoneMasked: str(d.buyer?.phoneMasked),
        visitCount: num(d.buyer?.visitCount),
        followsPartner: bool(d.buyer?.followsPartner),
      },
      items: row.items,
      tickets,
      ticketsTotal: num(d.ticketsTotal) ?? (tickets ? tickets.filter((t) => !t.cancelledAt).length : row.ticketsTotal),
      ticketsCheckedIn: num(d.ticketsCheckedIn) ?? (tickets ? tickets.filter((t) => t.checkedInAt).length : null),
      orderedAt: row.orderedAt,
      channel: str(d.channel),
      source: str(d.source),
      payment: { method: method(d.payment?.method ?? d.paymentMethod), cardLastFour: str(d.payment?.cardLastFour ?? d.cardLastFour), status: str(d.payment?.status) },
      money: {
        subtotalCents: num(d.money?.subtotalCents ?? d.subtotalCents),
        serviceFeeCents: num(d.money?.serviceFeeCents ?? d.serviceFeeCents),
        refundedCents: num(d.money?.refundedCents),
        totalCents: num(d.money?.guestPaidCents) ?? row.totalCents,
        currency,
      },
      timeline: (d.timeline ?? [])
        .filter((e): e is { type: string; at: string } & typeof e => typeof e.type === "string" && typeof e.at === "string")
        .map((e) => ({ type: e.type, at: e.at, actorName: personName(str(e.actorName)), channel: str(e.channel), detail: str(e.detail) })),
    },
  };
}

/* ───────────────────────── events (route 75) and tiers (route 76) ───────────────────────── */

type RawEvent = {
  id: string;
  title?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  status?: string | null;
  displayStatus?: string | null;
  venueName?: string | null;
  venue?: { name?: string | null } | null;
  heroImageUrl?: string | null;
  ticketsSold?: number | null;
  capacity?: number | null;
  checkedInCount?: number | null;
  payAtVenueEnabled?: boolean | null;
  isGuestEvent?: boolean | null;
  musicMode?: string | null;
};

export function mapEvent(e: RawEvent): EventOption {
  return {
    id: e.id,
    title: str(e.title) ?? "—",
    startsAt: e.startsAt ?? new Date(0).toISOString(),
    endsAt: str(e.endsAt),
    status: (e.status ?? "").toLowerCase(),
    venueName: str(e.venue?.name) ?? str(e.venueName),
    heroImageUrl: str(e.heroImageUrl),
    ticketsSold: num(e.ticketsSold),
    capacity: num(e.capacity),
    checkedIn: num(e.checkedInCount),
    displayStatus: str(e.displayStatus),
    payAtVenueEnabled: bool(e.payAtVenueEnabled),
    isGuestEvent: bool(e.isGuestEvent),
    musicMode: str(e.musicMode),
  };
}

/** Every event of the partner (route 75), oldest first. Drafts are left out. */
export async function loadEventOptions(): Promise<Attempt<EventOption[]>> {
  const res = await attempt(() => adminApiCall<{ items?: RawEvent[] } | RawEvent[]>("/v1/admin/events"));
  if (res.status !== "ok") return res;
  const raw = Array.isArray(res.data) ? res.data : (res.data.items ?? []);
  const items = raw.map(mapEvent).filter((e) => e.status !== "draft");
  items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { status: "ok", data: items };
}

/** End of an event, or start + 8 h when the end is not set. */
export const endOf = (e: Pick<EventOption, "startsAt" | "endsAt">) => (e.endsAt ? new Date(e.endsAt).getTime() : new Date(e.startsAt).getTime() + 8 * 3600_000);

/** Tonight = from 6 h before the start until the end (§ O.1). */
export const isTonight = (e: Pick<EventOption, "startsAt" | "endsAt">, now = Date.now()) => new Date(e.startsAt).getTime() - 6 * 3600_000 <= now && now < endOf(e);

type RawTier = {
  id?: string;
  name?: string;
  kind?: string | null;
  priceCents?: number | null;
  currency?: string | null;
  isFree?: boolean | null;
  isOnSale?: boolean | null;
  seatsAvailable?: number | null;
  duo?: unknown;
  studentPrice?: unknown;
  groupPack?: { size?: number } | null;
};

export async function loadTicketTypes(eventId: string): Promise<Attempt<{ tiers: TicketTypeOption[]; payAtVenueEnabled: boolean }>> {
  if (!ID_RE.test(eventId)) return { status: "notFound" };
  const res = await attempt(() =>
    adminApiCall<{ event?: { payAtVenueEnabled?: boolean | null; ticketTypes?: RawTier[] }; ticketTypes?: RawTier[] }>(`/v1/admin/events/${eventId}`),
  );
  if (res.status !== "ok") return res;
  const raw = res.data.ticketTypes ?? res.data.event?.ticketTypes ?? [];
  return {
    status: "ok",
    data: {
      payAtVenueEnabled: bool(res.data.event?.payAtVenueEnabled),
      tiers: raw
        .filter((t): t is RawTier & { id: string } => typeof t.id === "string")
        .map((t) => ({
          id: t.id,
          name: str(t.name) ?? "—",
          priceCents: num(t.priceCents) ?? 0,
          currency: (t.currency ?? "EUR").trim() || "EUR",
          isFree: bool(t.isFree) || (num(t.priceCents) ?? 0) === 0,
          isOnSale: typeof t.isOnSale === "boolean" ? t.isOnSale : null,
          seatsAvailable: num(t.seatsAvailable),
          kind: str(t.kind),
          duo: !!t.duo,
          student: !!t.studentPrice,
          groupPackSize: num(t.groupPack?.size),
        })),
    },
  };
}
