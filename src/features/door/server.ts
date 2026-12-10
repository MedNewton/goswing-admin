import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { ID_RE, mapTicket } from "@/features/bookings/server";
import type { DoorGuest, DoorGuestPage, DoorPayments, DoorStats, DoorStatus, DoorSummary, EventCheckins, ScanLogItem } from "./types";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const cur = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : "EUR");

/* ───────── KPI row: route 316, falling back to route 77 ───────── */

type RawSummary = {
  doorsOpenAt?: string | null;
  isOpen?: boolean;
  ticketsSold?: number;
  capacity?: number | null;
  checkedIn?: number;
  unpaidTickets?: number;
  dueCents?: number;
  cancelledTickets?: number;
  refundedCents?: number;
  waitlistCount?: number | null;
  guestListCount?: number;
  currency?: string;
};

export async function loadDoorSummary(eventId: string, capacity: number | null): Promise<Attempt<DoorSummary>> {
  if (!ID_RE.test(eventId)) return { status: "notFound" };
  const res = await attempt(() => adminApiCall<RawSummary>(`/v1/admin/events/${eventId}/door-summary`));
  if (res.status === "ok") {
    const s = res.data;
    return {
      status: "ok",
      data: {
        full: true,
        doorsOpenAt: str(s.doorsOpenAt),
        isOpen: s.isOpen ?? true,
        ticketsSold: num(s.ticketsSold),
        capacity: num(s.capacity),
        checkedIn: num(s.checkedIn),
        unpaidTickets: num(s.unpaidTickets),
        dueCents: num(s.dueCents),
        cancelledTickets: num(s.cancelledTickets),
        refundedCents: num(s.refundedCents),
        waitlistCount: num(s.waitlistCount),
        currency: cur(s.currency),
      },
    };
  }
  if (res.status !== "missing") return res;
  // Older server: event overview (route 77) gives sold and checked-in counts.
  const ov = await attempt(() => adminApiCall<{ totalTicketsSold?: number; checkedInCount?: number; currency?: string }>(`/v1/admin/events/${eventId}/overview`));
  if (ov.status !== "ok") return ov;
  return {
    status: "ok",
    data: {
      full: false,
      doorsOpenAt: null,
      isOpen: true,
      ticketsSold: num(ov.data.totalTicketsSold),
      capacity,
      checkedIn: num(ov.data.checkedInCount),
      unpaidTickets: null,
      dueCents: null,
      cancelledTickets: null,
      refundedCents: null,
      waitlistCount: null,
      currency: cur(ov.data.currency),
    },
  };
}

/* ───────── guest list: route 185 (one event) or 321 (all tonight) ───────── */

type RawGuest = Parameters<typeof mapTicket>[0] & {
  reservationId?: string | null;
  bookingRef?: string | null;
  buyerName?: string | null;
  reservationTickets?: number | null;
  reservationCheckedIn?: number | null;
  flags?: string[] | null;
  validBefore?: string | null;
  isGuestList?: boolean | null;
  isBanned?: boolean | null;
  guestId?: string | null;
  eventId?: string | null;
  eventTitle?: string | null;
};
type RawGuestPage = { items?: RawGuest[]; nextCursor?: string | null; hasMore?: boolean; total?: number; counts?: Partial<Record<string, number>> };

function mapGuest(g: RawGuest): DoorGuest {
  return {
    ...mapTicket(g),
    reservationId: str(g.reservationId),
    bookingRef: str(g.bookingRef),
    buyerName: str(g.buyerName),
    reservationTickets: num(g.reservationTickets),
    reservationCheckedIn: num(g.reservationCheckedIn),
    flags: Array.isArray(g.flags) ? g.flags.filter((f) => typeof f === "string") : [],
    validBefore: str(g.validBefore),
    isGuestList: g.isGuestList === true,
    isBanned: g.isBanned === true,
    guestId: str(g.guestId),
    eventId: str(g.eventId),
    eventTitle: str(g.eventTitle),
  };
}

/** Routes 185 / 321 `status`: the live server accepts `checkedIn | notCheckedIn | paid | unpaid | free | released | refunded | guest_list | cancelled`. */
const STATUS_PARAM: Record<DoorStatus, string | undefined> = {
  all: undefined,
  in: "checkedIn",
  no: "notCheckedIn",
  due: "unpaid",
  gl: "guest_list",
  cancel: "cancelled",
};

/** `eventId` is an event id, or "tonight" for every event happening now. */
export type GuestQuery = { eventId: string; q?: string; status?: DoorStatus; cursor?: string | null; limit?: number };

export async function loadDoorGuests(query: GuestQuery): Promise<Attempt<DoorGuestPage>> {
  const tonight = query.eventId === "tonight";
  if (!tonight && !ID_RE.test(query.eventId)) return { status: "notFound" };
  const params = {
    q: query.q?.trim() ? query.q.trim() : undefined,
    status: STATUS_PARAM[query.status ?? "all"],
    cursor: query.cursor ?? undefined,
    limit: query.limit ?? 50,
  };
  const res = await attempt(() =>
    tonight
      ? adminApiCall<RawGuestPage>("/v1/admin/door/guests", { query: { ...params, liveAt: new Date().toISOString() } })
      : adminApiCall<RawGuestPage>(`/v1/admin/events/${query.eventId}/guests`, { query: params }),
  );
  if (res.status !== "ok") return res;
  const p = res.data;
  const items = (Array.isArray(p.items) ? p.items : []).map(mapGuest);
  const c = p.counts;
  return {
    status: "ok",
    data: {
      items,
      nextCursor: p.hasMore === false ? null : (p.nextCursor ?? null),
      total: num(p.total),
      counts: c
        ? { all: num(c.all), in: num(c.checkedIn), no: num(c.notCheckedIn), due: num(c.unpaid), gl: num(c.guestList), cancel: num(c.cancelled) }
        : null,
    },
  };
}

/* ───────── tabs: scan log (317), door stats (318), door payments (319) ───────── */

const RESULTS = ["valid", "paid_at_door", "already_checked_in", "wrong_event", "invalid", "released", "refunded", "banned", "undone"] as const;

export async function loadScanLog(eventId: string, cursor?: string): Promise<Attempt<{ items: ScanLogItem[]; nextCursor: string | null }>> {
  if (!ID_RE.test(eventId)) return { status: "notFound" };
  type Raw = { id?: string; at?: string; result?: string; ticketCode?: string | null; holderName?: string | null; ticketTypeName?: string | null; otherEventTitle?: string | null; staff?: { name?: string | null } | null; method?: string | null };
  const res = await attempt(() => adminApiCall<{ items?: Raw[]; nextCursor?: string | null; hasMore?: boolean }>(`/v1/admin/events/${eventId}/scan-log`, { query: { cursor, limit: 50 } }));
  if (res.status !== "ok") return res;
  return {
    status: "ok",
    data: {
      items: (res.data.items ?? [])
        .filter((x): x is Raw & { at: string } => typeof x.at === "string")
        .map((x, i) => ({
          id: x.id ?? String(i),
          at: x.at,
          result: (RESULTS as readonly string[]).includes(x.result ?? "") ? (x.result as ScanLogItem["result"]) : "invalid",
          ticketCode: str(x.ticketCode),
          holderName: str(x.holderName),
          ticketTypeName: str(x.ticketTypeName),
          otherEventTitle: str(x.otherEventTitle),
          staffName: str(x.staff?.name),
          method: x.method === "qr" || x.method === "name" || x.method === "manual" ? x.method : null,
        })),
      nextCursor: res.data.hasMore === false ? null : (res.data.nextCursor ?? null),
    },
  };
}

export async function loadDoorStats(eventId: string): Promise<Attempt<DoorStats>> {
  if (!ID_RE.test(eventId)) return { status: "notFound" };
  type Raw = {
    arrivals?: { from?: string; count?: number }[];
    peak?: { from?: string; count?: number } | null;
    byTicketType?: { ticketTypeId?: string; name?: string; checkedIn?: number; sold?: number; capacity?: number | null; soldOut?: boolean }[];
    showUpRate?: number | null;
  };
  const res = await attempt(() => adminApiCall<Raw>(`/v1/admin/events/${eventId}/door-stats`, { query: { bucketMin: 30 } }));
  if (res.status !== "ok") return res;
  const d = res.data;
  return {
    status: "ok",
    data: {
      arrivals: (d.arrivals ?? []).filter((a): a is { from: string; count: number } => typeof a.from === "string" && typeof a.count === "number"),
      peak: d.peak && typeof d.peak.from === "string" ? { from: d.peak.from, count: num(d.peak.count) ?? 0 } : null,
      byTicketType: (d.byTicketType ?? []).map((x, i) => ({ id: x.ticketTypeId ?? String(i), name: str(x.name) ?? "—", checkedIn: num(x.checkedIn) ?? 0, sold: num(x.sold) ?? 0, capacity: num(x.capacity), soldOut: x.soldOut === true })),
      showUpRate: num(d.showUpRate),
    },
  };
}

export async function loadDoorPayments(eventId: string): Promise<Attempt<DoorPayments>> {
  if (!ID_RE.test(eventId)) return { status: "notFound" };
  type Raw = {
    byStaff?: { staff?: { userId?: string; name?: string | null }; cardCents?: number; cashCents?: number; totalCents?: number; cashCount?: { countedCents?: number; gapCents?: number; countedBy?: string | null; countedAt?: string | null } | null }[];
    totals?: { cardCents?: number; cashCents?: number; totalCents?: number };
    unpaidTickets?: number;
    dueCents?: number;
    currency?: string;
  };
  const res = await attempt(() => adminApiCall<Raw>(`/v1/admin/events/${eventId}/door-payments`));
  if (res.status !== "ok") return res;
  const d = res.data;
  return {
    status: "ok",
    data: {
      byStaff: (d.byStaff ?? [])
        .filter((x) => typeof x.staff?.userId === "string")
        .map((x) => ({
          userId: x.staff?.userId ?? "",
          name: str(x.staff?.name) ?? "—",
          cardCents: num(x.cardCents) ?? 0,
          cashCents: num(x.cashCents) ?? 0,
          totalCents: num(x.totalCents) ?? 0,
          counted: x.cashCount ? { countedCents: num(x.cashCount.countedCents) ?? 0, gapCents: num(x.cashCount.gapCents) ?? 0, countedBy: str(x.cashCount.countedBy) } : null,
        })),
      totals: { cardCents: num(d.totals?.cardCents) ?? 0, cashCents: num(d.totals?.cashCents) ?? 0, totalCents: num(d.totals?.totalCents) ?? 0 },
      unpaidTickets: num(d.unpaidTickets),
      dueCents: num(d.dueCents),
      currency: cur(d.currency),
    },
  };
}

/* ───────── "Check-ins by event" card: route 94 ───────── */

export async function loadCheckinsByEvent(): Promise<Attempt<EventCheckins[]>> {
  type Raw = { eventId?: string; eventTitle?: string; startsAt?: string | null; heroImageUrl?: string | null; ticketsSold?: number; ticketsCheckedIn?: number; totalReservations?: number; checkedIn?: number; capacity?: number | null };
  const now = Date.now();
  const res = await attempt(() =>
    adminApiCall<{ items?: Raw[] }>("/v1/admin/attendees/checkin-summary", {
      query: { liveAt: new Date(now).toISOString(), from: new Date(now - 12 * 3600_000).toISOString(), to: new Date(now + 14 * 86400_000).toISOString() },
    }),
  );
  if (res.status !== "ok") return res;
  return {
    status: "ok",
    data: (res.data.items ?? [])
      .filter((x): x is Raw & { eventId: string } => typeof x.eventId === "string")
      .map((x) => ({
        eventId: x.eventId,
        title: str(x.eventTitle) ?? "—",
        startsAt: str(x.startsAt),
        heroImageUrl: str(x.heroImageUrl),
        sold: num(x.ticketsSold) ?? num(x.totalReservations) ?? 0,
        checkedIn: num(x.ticketsCheckedIn) ?? num(x.checkedIn) ?? 0,
      })),
  };
}
