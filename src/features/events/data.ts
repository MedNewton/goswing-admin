import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { normalizeDetail, normalizeListItem, normalizeOverview, normalizeSeries } from "./normalize";
import type { EventDetail, EventListItem, EventOverview, EventSeries } from "./types";

type Items = { items?: unknown[]; counts?: Record<string, number> };

/** Route 75, full array (filters are applied here, so it works with and without § G.3 params). */
export async function loadEvents(): Promise<Attempt<EventListItem[]>> {
  const r = await attempt(() => adminApiCall<Items>("/v1/admin/events"));
  if (r.status !== "ok") return r;
  return { status: "ok", data: (r.data.items ?? []).map(normalizeListItem).filter((e) => e.id) };
}

export type EventsTab = "upcoming" | "drafts" | "past" | "all";
export type EventsSort = "date_asc" | "date_desc" | "best_selling" | "recently_edited";
export type EventsQuery = { tab: EventsTab; q: string; sort: EventsSort | null; from: string | null; to: string | null };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const endOf = (e: EventListItem) => new Date(e.endsAt ?? e.startsAt).getTime();

export function isPast(e: EventListItem, now = Date.now()) {
  return e.status === "completed" || endOf(e) <= now;
}

function inTab(e: EventListItem, tab: EventsTab, now: number) {
  if (tab === "all") return true;
  if (tab === "drafts") return e.status === "draft";
  if (tab === "past") return e.status !== "draft" && isPast(e, now);
  return e.status !== "draft" && !isPast(e, now);
}

/** § G.3 tab / q / from-to / sort, applied to the full list. */
export function filterEvents(items: EventListItem[], query: EventsQuery, now = Date.now()) {
  const counts = {
    upcoming: items.filter((e) => inTab(e, "upcoming", now)).length,
    drafts: items.filter((e) => inTab(e, "drafts", now)).length,
    past: items.filter((e) => inTab(e, "past", now)).length,
    all: items.length,
  };
  let rows = items.filter((e) => inTab(e, query.tab, now));
  const q = fold(query.q.trim());
  if (q) {
    rows = rows.filter((e) => fold([e.title, e.venue?.name ?? "", e.venue?.city ?? "", e.organizerName ?? "", ...e.artistNames].join(" ")).includes(q));
  }
  if (query.from) {
    const from = new Date(`${query.from}T00:00:00Z`).getTime() - 14 * 3600000;
    rows = rows.filter((e) => endOf(e) >= from);
  }
  if (query.to) {
    const to = new Date(`${query.to}T23:59:59Z`).getTime() + 12 * 3600000;
    rows = rows.filter((e) => new Date(e.startsAt).getTime() <= to);
  }
  const sort = query.sort ?? (query.tab === "past" || query.tab === "all" ? "date_desc" : "date_asc");
  const time = (e: EventListItem) => new Date(e.startsAt).getTime();
  rows = [...rows].sort((a, b) => {
    if (sort === "date_desc") return time(b) - time(a);
    if (sort === "best_selling") return (b.ticketsSold ?? b.reservationCount) - (a.ticketsSold ?? a.reservationCount) || time(a) - time(b);
    if (sort === "recently_edited") return new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime();
    return time(a) - time(b);
  });
  return { rows, counts, sort };
}

/** Route 76. */
export async function loadEvent(id: string): Promise<Attempt<EventDetail>> {
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/events/${encodeURIComponent(id)}`));
  if (r.status !== "ok") return r;
  return { status: "ok", data: normalizeDetail(r.data) };
}

/** Route 271: the series an occurrence belongs to (§ G.16a). An unreadable answer counts as `missing`. */
export async function loadSeries(seriesId: string): Promise<Attempt<EventSeries>> {
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/event-series/${encodeURIComponent(seriesId)}`));
  if (r.status !== "ok") return r;
  const series = normalizeSeries(r.data, seriesId);
  return series ? { status: "ok", data: series } : { status: "missing" };
}

/** Route 77. */
export async function loadOverview(id: string): Promise<Attempt<EventOverview>> {
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/events/${encodeURIComponent(id)}/overview`));
  if (r.status !== "ok") return r;
  return { status: "ok", data: normalizeOverview(r.data) };
}

export type LatestBooking = { id: string; name: string; summary: string; status: string; totalCents: number; currency: string; orderedAt: string };

type RawOrder = {
  id: string;
  eventId: string;
  status: string;
  billing?: { firstName?: string | null; lastName?: string | null; email?: string | null } | null;
  totalAmountCents?: number;
  currency?: string;
  orderedAt: string;
  items?: { ticketTypeName: string; quantity: number }[];
};

/** Route 90 `?eventId=`: the 4 most recent bookings. */
export async function loadLatestBookings(eventId: string): Promise<Attempt<LatestBooking[]>> {
  const r = await attempt(() => adminApiCall<{ items?: RawOrder[] }>("/v1/admin/orders", { query: { eventId, limit: 4 } }));
  if (r.status !== "ok") return r;
  const rows = (r.data.items ?? [])
    .filter((o) => o.eventId === eventId)
    .sort((a, b) => new Date(b.orderedAt).getTime() - new Date(a.orderedAt).getTime())
    .slice(0, 4)
    .map((o) => {
      const first = o.billing?.firstName?.trim() ?? "";
      const last = o.billing?.lastName?.trim() ?? "";
      const short = [first, last ? `${last[0]}.` : ""].filter(Boolean).join(" ");
      const name = short !== "" ? short : (o.billing?.email ?? "—");
      return {
        id: o.id,
        name,
        summary: (o.items ?? []).map((i) => `${i.quantity} × ${i.ticketTypeName}`).join(" · "),
        status: o.status,
        totalCents: o.totalAmountCents ?? 0,
        currency: (o.currency ?? "EUR").trim(),
        orderedAt: o.orderedAt,
      };
    });
  return { status: "ok", data: rows };
}

export type TopSong = { title: string; artist: string; count: number };

/** Route 108 `?eventId=`: top 3 suggested songs. */
export async function loadTopSongs(eventId: string): Promise<Attempt<TopSong[]>> {
  const r = await attempt(() =>
    adminApiCall<{ items?: { eventId: string; trackTitle: string; artistName: string; suggestionCount?: number | null }[] }>("/v1/admin/song-suggestions", { query: { eventId } }),
  );
  if (r.status !== "ok") return r;
  const map = new Map<string, TopSong>();
  for (const s of r.data.items ?? []) {
    if (s.eventId !== eventId) continue;
    const key = `${s.trackTitle}::${s.artistName}`.toLowerCase();
    const cur = map.get(key) ?? { title: s.trackTitle, artist: s.artistName, count: 0 };
    cur.count += typeof s.suggestionCount === "number" ? s.suggestionCount : 1;
    map.set(key, cur);
  }
  return { status: "ok", data: [...map.values()].sort((a, b) => b.count - a.count).slice(0, 3) };
}
