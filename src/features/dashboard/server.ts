import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { endOf, isTonight, loadBookings, loadEventOptions } from "@/features/bookings/server";
import type { BookingRow, EventOption } from "@/features/bookings/types";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

export type TonightEvent = {
  eventId: string;
  title: string;
  venueName: string | null;
  isPartnerVenue: boolean;
  startsAt: string | null;
  doorsOpenAt: string | null;
  ticketsSold: number | null;
  capacity: number | null;
  checkedIn: number | null;
  onlineRevenueCents: number | null;
  doorRevenueCents: number | null;
  guestList: { used: number; capacity: number } | null;
  liveVotes: number | null;
  currency: string;
};

export type Dashboard = {
  /** false when built from older routes (route 343 missing). */
  full: boolean;
  ticketsSold: { value: number | null; previous: number | null };
  checkedIn: { value: number | null; showUpRate: number | null };
  upcoming: { value: number | null; nextStartsAt: string | null };
  rating: { average: number | null; count: number | null; sourcesCount: number | null };
  tonight: TonightEvent[];
  revenue: { valueCents: number | null; previousCents: number | null; daily: { date: string; cents: number }[]; currency: string } | null;
  ratingBySource: { source: string; average: number | null; count: number | null }[];
  upcomingEvents: EventOption[];
  latest: BookingRow[];
};

type Raw = {
  kpis?: {
    ticketsSold?: { value?: number; previous?: number | null };
    checkedIn?: { value?: number; showUpRate?: number | null };
    upcomingEvents?: { value?: number; nextStartsAt?: string | null };
    rating?: { average?: number | null; count?: number | null; sourcesCount?: number | null };
  };
  tonight?: Record<string, unknown>[];
  revenue?: { valueCents?: number | null; previousCents?: number | null; daily?: { date?: string; cents?: number }[]; currency?: string } | null;
  ratingBySource?: { source?: string; average?: number | null; count?: number | null }[];
};

function mapTonight(x: Record<string, unknown>, currency: string): TonightEvent | null {
  if (typeof x.eventId !== "string") return null;
  const gl = x.guestList as { used?: number; capacity?: number } | null | undefined;
  return {
    eventId: x.eventId,
    title: str(x.title) ?? "—",
    venueName: str(x.venueName),
    isPartnerVenue: x.isPartnerVenue === true,
    startsAt: str(x.startsAt),
    doorsOpenAt: str(x.doorsOpenAt),
    ticketsSold: num(x.ticketsSold),
    capacity: num(x.capacity),
    checkedIn: num(x.checkedIn),
    onlineRevenueCents: num(x.onlineRevenueCents),
    doorRevenueCents: num(x.doorRevenueCents),
    guestList: gl && typeof gl.used === "number" && typeof gl.capacity === "number" ? { used: gl.used, capacity: gl.capacity } : null,
    liveVotes: num(x.liveVotes),
    currency: str(x.currency)?.trim() ?? currency,
  };
}

/**
 * The live route 343 sends no `startsAt` and no `capacity` on tonight items (the spec
 * has `doorsOpenAt` / `endsAt`): take them from the route 75 event when we have it.
 */
function withEvent(x: TonightEvent, events: EventOption[]): TonightEvent {
  const e = events.find((ev) => ev.id === x.eventId);
  return {
    ...x,
    startsAt: x.startsAt ?? e?.startsAt ?? x.doorsOpenAt,
    capacity: x.capacity ?? e?.capacity ?? null,
    venueName: x.venueName ?? e?.venueName ?? null,
  };
}

const fromEvent = (e: EventOption, currency: string): TonightEvent => ({
  eventId: e.id,
  title: e.title,
  venueName: e.venueName,
  isPartnerVenue: false,
  startsAt: e.startsAt,
  doorsOpenAt: null,
  ticketsSold: e.ticketsSold,
  capacity: e.capacity,
  checkedIn: e.checkedIn,
  onlineRevenueCents: null,
  doorRevenueCents: null,
  guestList: null,
  liveVotes: null,
  currency,
});

/**
 * Home data: route 343 when deployed, plus route 75 (upcoming events) and
 * route 90 (latest bookings). Without 343, KPIs are rebuilt from 75 / 90 / 114.
 */
export async function loadDashboard(partnerCurrency: string): Promise<Attempt<Dashboard>> {
  const now = Date.now();
  const [dash, eventsRes, latestRes] = await Promise.all([
    attempt(() => adminApiCall<Raw>("/v1/admin/dashboard", { query: { liveAt: new Date(now).toISOString(), days: 30 } })),
    loadEventOptions(),
    loadBookings({ limit: 4, sort: "newest" }),
  ]);
  if (dash.status === "forbidden" || dash.status === "error") return dash;

  const events = eventsRes.status === "ok" ? eventsRes.data.filter((e) => e.status !== "cancelled") : [];
  const future = events.filter((e) => new Date(e.startsAt).getTime() > now);
  const upcomingEvents = future.slice(0, 3);
  const latest = latestRes.status === "ok" ? latestRes.data.list.rows : [];

  if (dash.status === "ok") {
    const d = dash.data;
    const k = d.kpis ?? {};
    const tonight = (d.tonight ?? [])
      .map((x) => mapTonight(x, partnerCurrency))
      .filter((x): x is TonightEvent => x !== null)
      .map((x) => withEvent(x, events));
    return {
      status: "ok",
      data: {
        full: true,
        ticketsSold: { value: num(k.ticketsSold?.value), previous: num(k.ticketsSold?.previous) },
        checkedIn: { value: num(k.checkedIn?.value), showUpRate: num(k.checkedIn?.showUpRate) },
        upcoming: { value: num(k.upcomingEvents?.value), nextStartsAt: str(k.upcomingEvents?.nextStartsAt) },
        rating: { average: num(k.rating?.average), count: num(k.rating?.count), sourcesCount: num(k.rating?.sourcesCount) },
        tonight,
        revenue: d.revenue
          ? {
              valueCents: num(d.revenue.valueCents),
              previousCents: num(d.revenue.previousCents),
              daily: (d.revenue.daily ?? []).filter((p): p is { date: string; cents: number } => typeof p.date === "string" && typeof p.cents === "number"),
              currency: str(d.revenue.currency)?.trim() ?? partnerCurrency,
            }
          : null,
        ratingBySource: (d.ratingBySource ?? []).filter((s) => typeof s.source === "string").map((s) => ({ source: s.source ?? "", average: num(s.average), count: num(s.count) })),
        upcomingEvents,
        latest,
      },
    };
  }

  // Route 343 missing: rebuild what we can.
  if (eventsRes.status !== "ok" && latestRes.status !== "ok") return eventsRes.status === "missing" ? latestRes : eventsRes;
  const since = now - 30 * 86400_000;
  const all = latestRes.status === "ok" && latestRes.data.local ? (latestRes.data.exportRows ?? []) : null;
  const recent = all?.filter((r) => new Date(r.orderedAt).getTime() >= since && !["cancelled", "declined", "refunded", "awaitingPayment"].includes(r.status)) ?? null;
  const overview = await attempt(() => adminApiCall<{ stats?: { avgRating?: number | null; currency?: string } }>("/v1/admin/overview"));
  const avg = overview.status === "ok" ? num(overview.data.stats?.avgRating) : null;

  let revenue: Dashboard["revenue"] = null;
  if (recent) {
    const currency = recent[0]?.currency ?? partnerCurrency;
    const byDay = new Map<string, number>();
    for (let i = 29; i >= 0; i--) byDay.set(new Date(now - i * 86400_000).toISOString().slice(0, 10), 0);
    for (const r of recent) {
      const day = r.orderedAt.slice(0, 10);
      if (byDay.has(day)) byDay.set(day, (byDay.get(day) ?? 0) + r.totalCents);
    }
    revenue = { valueCents: recent.reduce((s, r) => s + r.totalCents, 0), previousCents: null, daily: [...byDay].map(([date, cents]) => ({ date, cents })), currency };
  }

  return {
    status: "ok",
    data: {
      full: false,
      ticketsSold: { value: recent ? recent.reduce((s, r) => s + (r.ticketsTotal ?? 0), 0) : null, previous: null },
      checkedIn: { value: null, showUpRate: null },
      upcoming: { value: eventsRes.status === "ok" ? future.length : null, nextStartsAt: future[0]?.startsAt ?? null },
      rating: { average: avg && avg > 0 ? avg : null, count: null, sourcesCount: null },
      tonight: events.filter((e) => isTonight(e, now) && endOf(e) > now).map((e) => fromEvent(e, partnerCurrency)),
      revenue,
      ratingBySource: [],
      upcomingEvents,
      latest,
    },
  };
}

export type AttentionItem = { key: "hosting" | "venueApprovals" | "reviews" | "doorCash" | "agreement"; count: number; href: string; detail: string | null };

/**
 * "Needs your attention" (route 344). Test mode (§ A.9): refund requests,
 * disputes and payout account items are left out.
 */
export async function loadAttention(): Promise<Attempt<AttentionItem[]>> {
  type R = {
    hostingRequestsIncoming?: { count?: number };
    venueApprovalsPending?: { count?: number; oldestVenueName?: string | null };
    reviewsToAnswer?: { count?: number; oldestAt?: string | null };
    doorCashToConfirm?: { count?: number; latest?: { eventId?: string; staffName?: string | null } | null };
    agreementToSign?: { version?: string; acceptBy?: string | null } | null;
  };
  const res = await attempt(() => adminApiCall<R>("/v1/admin/attention"));
  if (res.status !== "ok") return res;
  const d = res.data;
  const out: AttentionItem[] = [];
  const c = (v: { count?: number } | undefined) => num(v?.count) ?? 0;
  if (c(d.hostingRequestsIncoming) > 0) out.push({ key: "hosting", count: c(d.hostingRequestsIncoming), href: "/workspace/venues", detail: null });
  if (c(d.venueApprovalsPending) > 0) out.push({ key: "venueApprovals", count: c(d.venueApprovalsPending), href: "/workspace/events", detail: str(d.venueApprovalsPending?.oldestVenueName) });
  if (c(d.reviewsToAnswer) > 0) out.push({ key: "reviews", count: c(d.reviewsToAnswer), href: "/workspace/reviews", detail: str(d.reviewsToAnswer?.oldestAt) });
  if (c(d.doorCashToConfirm) > 0) {
    const ev = d.doorCashToConfirm?.latest?.eventId;
    out.push({ key: "doorCash", count: c(d.doorCashToConfirm), href: ev ? `/workspace/door?event=${encodeURIComponent(ev)}&tab=cash` : "/workspace/door", detail: str(d.doorCashToConfirm?.latest?.staffName) });
  }
  if (d.agreementToSign?.version) out.push({ key: "agreement", count: 1, href: "/workspace/verification", detail: str(d.agreementToSign.acceptBy) });
  return { status: "ok", data: out };
}
