import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { ID_RE } from "@/features/bookings/server";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
type Pair = { value: number | null; previous: number | null };
const pair = (v: unknown): Pair => {
  const o = (v && typeof v === "object" ? v : {}) as { value?: unknown; previous?: unknown };
  return { value: num(o.value), previous: num(o.previous) };
};

export type SourceBucket = "map" | "discover" | "page_followers" | "shared_links" | "groups";
const BUCKETS: SourceBucket[] = ["map", "discover", "page_followers", "shared_links", "groups"];

export type Analytics = {
  kpis: { revenueCents: Pair; ticketsSold: Pair; showUpRate: Pair; avgRating: Pair; newFollowers: Pair; songRequests: Pair };
  weekly: { weekStart: string; revenueCents: number; tickets: number }[];
  sources: { bucket: SourceBucket; bookings: number; share: number }[];
  events: { eventId: string; title: string; startsAt: string | null; sold: number | null; capacity: number | null; checkedIn: number | null; showUpRate: number | null; revenueCents: number | null; songRequests: number | null; avgRating: number | null }[];
  music: { participationRate: number | null; topSongs: { title: string; artistName: string | null; votes: number; played: boolean }[] } | null;
  page: { followers: number | null; followersDelta: number | null; profileVisits: number | null; profileVisitsPrevious: number | null; followersWeekly: { weekStart: string; newFollowers: number }[] } | null;
  ratings: { average: number | null; count: number | null; distribution: Record<1 | 2 | 3 | 4 | 5, number>; bySource: { source: string; average: number | null; count: number | null }[]; toAnswer: number | null } | null;
  audience: { returningShare: number | null; groupShare: number | null; byWeekday: { weekday: number; share: number }[] } | null;
  currency: string;
};

type Raw = Record<string, unknown> & {
  kpis?: Record<string, unknown>;
  weekly?: { weekStart?: string; revenueCents?: number; tickets?: number }[];
  sources?: { bucket?: string; bookings?: number; share?: number }[];
  events?: Record<string, unknown>[];
  music?: { participationRate?: number | null; topSongs?: { title?: string; artistName?: string | null; votes?: number; played?: boolean }[] } | null;
  page?: { followers?: number | null; followersDelta?: number | null; profileVisits?: number | null; profileVisitsPrevious?: number | null; followersWeekly?: { weekStart?: string; newFollowers?: number }[] } | null;
  ratings?: { average?: number | null; count?: number | null; distribution?: Record<string, number>; bySource?: { source?: string; average?: number; count?: number }[]; toAnswer?: number | null } | null;
  audience?: { returningShare?: number | null; groupShare?: number | null; byWeekday?: { weekday?: number; share?: number }[] } | null;
  currency?: string;
};

/** Route 345. `from` / `to` are ISO instants (to exclusive). */
export async function loadAnalytics(q: { from: string; to: string; eventId?: string; currency: string }): Promise<Attempt<Analytics>> {
  if (q.eventId && !ID_RE.test(q.eventId)) return { status: "notFound" };
  const res = await attempt(() => adminApiCall<Raw>("/v1/admin/analytics", { query: { from: q.from, to: q.to, eventId: q.eventId } }));
  if (res.status !== "ok") return res;
  const d = res.data;
  const k = d.kpis ?? {};
  const dist = d.ratings?.distribution ?? {};
  return {
    status: "ok",
    data: {
      kpis: { revenueCents: pair(k.revenueCents), ticketsSold: pair(k.ticketsSold), showUpRate: pair(k.showUpRate), avgRating: pair(k.avgRating), newFollowers: pair(k.newFollowers), songRequests: pair(k.songRequests) },
      weekly: (d.weekly ?? []).filter((w): w is { weekStart: string } & typeof w => typeof w.weekStart === "string").map((w) => ({ weekStart: w.weekStart, revenueCents: num(w.revenueCents) ?? 0, tickets: num(w.tickets) ?? 0 })),
      sources: (d.sources ?? [])
        // Groups under 10 people come back as null (§ O privacy rule): leave those rows out rather than show 0 %.
        .filter((s): s is typeof s & { bucket: SourceBucket } => (BUCKETS as string[]).includes(s.bucket ?? "") && num(s.share) !== null)
        .map((s) => ({ bucket: s.bucket, bookings: num(s.bookings) ?? 0, share: num(s.share) ?? 0 })),
      events: (d.events ?? [])
        .filter((e) => typeof e.eventId === "string")
        .map((e) => ({
          eventId: e.eventId as string,
          title: str(e.title) ?? "—",
          startsAt: str(e.startsAt),
          sold: num(e.sold),
          capacity: num(e.capacity),
          checkedIn: num(e.checkedIn),
          showUpRate: num(e.showUpRate),
          revenueCents: num(e.revenueCents),
          songRequests: num(e.songRequests),
          avgRating: num(e.avgRating),
        })),
      music: d.music
        ? {
            participationRate: num(d.music.participationRate),
            topSongs: (d.music.topSongs ?? []).filter((s) => typeof s.title === "string").slice(0, 10).map((s) => ({ title: s.title ?? "", artistName: str(s.artistName), votes: num(s.votes) ?? 0, played: s.played === true })),
          }
        : null,
      page: d.page
        ? {
            followers: num(d.page.followers),
            followersDelta: num(d.page.followersDelta),
            profileVisits: num(d.page.profileVisits),
            profileVisitsPrevious: num(d.page.profileVisitsPrevious),
            followersWeekly: (d.page.followersWeekly ?? []).filter((w): w is { weekStart: string; newFollowers?: number } => typeof w.weekStart === "string").map((w) => ({ weekStart: w.weekStart, newFollowers: num(w.newFollowers) ?? 0 })),
          }
        : null,
      ratings: d.ratings
        ? {
            average: num(d.ratings.average),
            count: num(d.ratings.count),
            distribution: { 5: num(dist["5"]) ?? 0, 4: num(dist["4"]) ?? 0, 3: num(dist["3"]) ?? 0, 2: num(dist["2"]) ?? 0, 1: num(dist["1"]) ?? 0 },
            bySource: (d.ratings.bySource ?? []).filter((s) => typeof s.source === "string").map((s) => ({ source: s.source ?? "", average: num(s.average), count: num(s.count) })),
            toAnswer: num(d.ratings.toAnswer),
          }
        : null,
      audience: d.audience
        ? {
            returningShare: num(d.audience.returningShare),
            groupShare: num(d.audience.groupShare),
            byWeekday: (d.audience.byWeekday ?? []).filter((w): w is { weekday: number; share: number } => typeof w.weekday === "number" && typeof w.share === "number"),
          }
        : null,
      currency: str(d.currency)?.trim() ?? q.currency,
    },
  };
}

export type DeepDive = {
  title: string | null;
  sold: number | null;
  capacity: number | null;
  showUpRate: number | null;
  grossCents: number | null;
  doorRevenueCents: number | null;
  refundsCount: number | null;
  avgRating: number | null;
  ticketTypes: { name: string; sold: number; capacity: number | null; soldOut: boolean }[];
  arrivals: { from: string; count: number }[];
  topSongs: { title: string; votes: number; played: boolean }[];
  currency: string;
};

/** Event deep dive (route 77, Phase 5 fields when present). */
export async function loadDeepDive(eventId: string, fallbackCurrency: string): Promise<Attempt<DeepDive>> {
  if (!ID_RE.test(eventId)) return { status: "notFound" };
  type R = {
    totalTicketsSold?: number;
    totalRevenueCents?: number;
    checkedInCount?: number | null;
    /** Live route 77 (Phase 4): money split; Phase 5 adds `doorRevenueCents` at the top level. */
    revenueSplit?: { grossCents?: number | null; doorCents?: number | null; refundsCents?: number | null } | null;
    capacity?: number | null;
    showUpRate?: number | null;
    doorRevenueCents?: number | null;
    refundsCount?: number | null;
    avgRating?: number | null;
    reviewScore?: number | null;
    currency?: string;
    ticketTypes?: { name?: string; sold?: number; capacity?: number | null; soldOut?: boolean }[];
    ticketSalesBreakdown?: { ticketTypeName?: string; ticketsSold?: number; capacity?: number | null }[];
    arrivalsByHour?: { arrivals?: { from?: string; count?: number }[] } | { from?: string; count?: number }[] | null;
    music?: { topSongs?: { title?: string; votes?: number; played?: boolean }[] } | null;
  };
  const res = await attempt(() => adminApiCall<R>(`/v1/admin/events/${eventId}/overview`));
  if (res.status !== "ok") return res;
  const d = res.data;
  const arr = Array.isArray(d.arrivalsByHour) ? d.arrivalsByHour : (d.arrivalsByHour?.arrivals ?? []);
  const split = d.revenueSplit ?? null;
  const sold = num(d.totalTicketsSold);
  const checkedIn = num(d.checkedInCount);
  // A capacity of 0 means "not set" on the live server (unlimited tiers).
  const cap = (v: unknown) => {
    const c = num(v);
    return c !== null && c > 0 ? c : null;
  };
  return {
    status: "ok",
    data: {
      title: null,
      sold,
      capacity: cap(d.capacity),
      showUpRate: num(d.showUpRate) ?? (sold && checkedIn !== null ? checkedIn / sold : null),
      grossCents: num(split?.grossCents) ?? num(d.totalRevenueCents),
      doorRevenueCents: num(d.doorRevenueCents) ?? num(split?.doorCents),
      refundsCount: num(d.refundsCount),
      avgRating: num(d.avgRating) ?? num(d.reviewScore),
      ticketTypes: d.ticketTypes
        ? d.ticketTypes.map((x) => ({ name: str(x.name) ?? "—", sold: num(x.sold) ?? 0, capacity: num(x.capacity), soldOut: x.soldOut === true }))
        : (d.ticketSalesBreakdown ?? []).map((x) => ({ name: str(x.ticketTypeName) ?? "—", sold: num(x.ticketsSold) ?? 0, capacity: cap(x.capacity), soldOut: false })),
      arrivals: arr.filter((a): a is { from: string; count: number } => typeof a.from === "string" && typeof a.count === "number"),
      topSongs: (d.music?.topSongs ?? []).filter((s) => typeof s.title === "string").slice(0, 5).map((s) => ({ title: s.title ?? "", votes: num(s.votes) ?? 0, played: s.played === true })),
      currency: str(d.currency)?.trim() ?? fallbackCurrency,
    },
  };
}
