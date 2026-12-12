import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { ID_RE } from "@/features/bookings/server";
import { BAN_REASONS, type BanReason, type GuestListItem, type GuestProfile, type GuestSort, type GuestSummary, type GuestTag, type Segment, type TagKey } from "./types";

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const TAGS: TagKey[] = ["regular", "new", "notBack", "banned", "vip", "groupLeader"];

type RawItem = {
  guestId?: string;
  displayName?: string | null;
  email?: string | null;
  relation?: { follows?: boolean; groupMember?: boolean; bookingsCount?: number } | null;
  tags?: { key?: string; kind?: string }[] | null;
  visitsCount?: number | null;
  lastVisitAt?: string | null;
  totalSpentCents?: number | null;
  currency?: string | null;
  isBanned?: boolean | null;
};

function mapItem(g: RawItem & { guestId: string }): GuestListItem {
  return {
    guestId: g.guestId,
    displayName: str(g.displayName) ?? "—",
    email: str(g.email),
    follows: g.relation?.follows === true,
    groupMember: g.relation?.groupMember === true,
    bookingsCount: num(g.relation?.bookingsCount),
    tags: (g.tags ?? [])
      .filter((x): x is { key: TagKey; kind?: string } => (TAGS as string[]).includes(x.key ?? ""))
      .map((x): GuestTag => ({ key: x.key, kind: x.kind === "manual" ? "manual" : "computed" })),
    visitsCount: num(g.visitsCount),
    lastVisitAt: str(g.lastVisitAt),
    totalSpentCents: num(g.totalSpentCents),
    currency: str(g.currency)?.trim() ?? "EUR",
    isBanned: g.isBanned === true,
  };
}

export type GuestQuery = { q?: string; segment?: Segment; eventId?: string; sort?: GuestSort; cursor?: string; limit?: number };

/** Route 322. */
export async function loadGuests(query: GuestQuery): Promise<Attempt<{ items: GuestListItem[]; total: number | null; nextCursor: string | null }>> {
  const res = await attempt(() =>
    adminApiCall<{ items?: RawItem[]; total?: number; nextCursor?: string | null; hasMore?: boolean }>("/v1/admin/guests", {
      query: {
        q: query.q?.trim() ? query.q.trim() : undefined,
        segment: query.segment ?? "all",
        eventId: query.eventId,
        sort: query.sort ?? "lastVisit",
        limit: query.limit ?? 25,
        cursor: query.cursor,
      },
    }),
  );
  if (res.status !== "ok") return res;
  return {
    status: "ok",
    data: {
      items: (res.data.items ?? []).filter((g): g is RawItem & { guestId: string } => typeof g.guestId === "string").map(mapItem),
      total: num(res.data.total),
      nextCursor: res.data.hasMore === false ? null : (res.data.nextCursor ?? null),
    },
  };
}

/** Route 323. */
export async function loadGuestSummary(): Promise<Attempt<GuestSummary>> {
  const res = await attempt(() => adminApiCall<Partial<Record<keyof GuestSummary, number>>>("/v1/admin/guests/summary"));
  if (res.status !== "ok") return res;
  const s = res.data;
  return { status: "ok", data: { total: num(s.total), regulars: num(s.regulars), vip: num(s.vip), new30d: num(s.new30d), notBack: num(s.notBack), banned: num(s.banned) } };
}

/** Route 324. */
export async function loadGuest(guestId: string): Promise<Attempt<GuestProfile>> {
  if (!ID_RE.test(guestId)) return { status: "notFound" };
  type Raw = RawItem & {
    avgRatingGiven?: number | null;
    visits?: { reservationId?: string; bookingRef?: string; eventTitle?: string; startsAt?: string; ticketSummary?: string; amountCents?: number; currency?: string }[] | null;
    review?: { rating?: number; comment?: string | null; eventTitle?: string | null; createdAt?: string | null } | null;
    notes?: { id?: string; text?: string; author?: { name?: string | null } | null; createdAt?: string | null }[] | null;
    ban?: { reason?: string; until?: string | null; note?: string | null; bannedBy?: { name?: string | null } | null } | null;
  };
  const res = await attempt(() => adminApiCall<Raw>(`/v1/admin/guests/${guestId}`));
  if (res.status !== "ok") return res;
  const g = res.data;
  return {
    status: "ok",
    data: {
      ...mapItem({ ...g, guestId: g.guestId ?? guestId }),
      avgRatingGiven: num(g.avgRatingGiven),
      visits: (g.visits ?? []).slice(0, 50).map((v) => ({
        reservationId: str(v.reservationId),
        bookingRef: str(v.bookingRef),
        eventTitle: str(v.eventTitle) ?? "—",
        startsAt: str(v.startsAt),
        ticketSummary: str(v.ticketSummary),
        amountCents: num(v.amountCents),
        currency: str(v.currency)?.trim() ?? "EUR",
      })),
      review: g.review && typeof g.review.rating === "number" ? { rating: g.review.rating, comment: str(g.review.comment), eventTitle: str(g.review.eventTitle), createdAt: str(g.review.createdAt) } : null,
      notes: (g.notes ?? [])
        .filter((n): n is typeof n & { id: string; text: string } => typeof n.id === "string" && typeof n.text === "string")
        .map((n) => ({ id: n.id, text: n.text, author: str(n.author?.name), createdAt: str(n.createdAt) })),
      ban: g.ban
        ? {
            reason: (BAN_REASONS as string[]).includes(g.ban.reason ?? "") ? (g.ban.reason as BanReason) : "other",
            until: str(g.ban.until),
            note: str(g.ban.note),
            bannedBy: str(g.ban.bannedBy?.name),
          }
        : null,
    },
  };
}
