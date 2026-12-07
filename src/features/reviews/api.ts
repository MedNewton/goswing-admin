import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { arr, items, num, obj, str, type Obj } from "@/features/venues/read";
import type { Review, ReviewSource, ReviewSummary, ReviewTarget, Theme } from "./types";

const SOURCES: ReviewSource[] = ["gooswing", "google", "tripadvisor"];

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/** Both the Phase 5 AdminReview and the Phase 3 event / venue review shapes. */
function mapReview(v: unknown, fallbackTarget: ReviewTarget, venueName: string | null = null): Review | null {
  const o = obj(v);
  const id = str(o.id);
  const rating = num(o.rating);
  if (!id || rating === null) return null;
  const author = obj(o.author);
  const name = str(author.displayName) ?? str(o.userName) ?? "—";
  const t = str(o.targetType);
  const target: ReviewTarget = t === "event" || t === "venue" || t === "organizer" ? t : fallbackTarget;
  const s = str(o.source);
  const source: ReviewSource = (SOURCES as string[]).includes(s ?? "") ? (s as ReviewSource) : "gooswing";
  const reply = o.reply && typeof o.reply === "object" ? obj(o.reply) : null;
  const replyText = reply ? str(reply.text) : str(o.adminReply);
  const report = o.report && typeof o.report === "object" ? obj(o.report) : null;
  return {
    id,
    targetType: target,
    source,
    eventId: str(o.eventId),
    eventTitle: str(o.eventTitle),
    venueId: str(o.venueId),
    venueName,
    author: { displayName: name, initials: str(author.initials) ?? initialsOf(name), avatarUrl: str(author.avatarUrl) ?? str(o.userAvatarUrl) },
    rating: Math.max(1, Math.min(5, Math.round(rating))),
    comment: str(o.comment) ?? "",
    createdAt: str(o.createdAt) ?? new Date(0).toISOString(),
    reply: replyText ? { text: replyText, repliedAt: reply ? str(reply.repliedAt) : str(o.adminReplyAt), repliedBy: reply ? str(reply.repliedBy) : null } : null,
    canReply: typeof o.canReply === "boolean" ? o.canReply : source === "gooswing",
    externalUrl: str(o.externalUrl),
    report: report ? { status: str(report.status) ?? "open", decision: str(report.decision), decisionReason: str(report.decisionReason) } : null,
  };
}

/**
 * Every review of the partner (EXT route 102 with `targetType=all`, full array).
 * A Phase 3 server ignores `targetType` and returns event reviews only: then the
 * venue reviews of each venue (route 89) are added, so venue partners see them.
 */
export function listReviews(venues: { id: string; name: string }[]): Promise<Attempt<{ reviews: Review[]; legacy: boolean }>> {
  return attempt(async () => {
    const raw = items(await adminApiCall<unknown>("/v1/admin/reviews", { query: { targetType: "all" } }));
    const legacy = raw.length === 0 || !raw.some((r) => "targetType" in obj(r) || "reply" in obj(r));
    const reviews = raw.map((r) => mapReview(r, "event")).filter((r): r is Review => r !== null);
    if (legacy && venues.length) {
      const extra = await Promise.all(
        venues.map(async (v) => {
          const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/venues/${encodeURIComponent(v.id)}/reviews`));
          return r.status === "ok" ? items(r.data).map((x) => mapReview(x, "venue", v.name)).filter((x): x is Review => x !== null) : [];
        }),
      );
      const seen = new Set(reviews.map((r) => `${r.targetType}:${r.id}`));
      for (const r of extra.flat()) if (!seen.has(`${r.targetType}:${r.id}`)) reviews.push({ ...r, targetType: "venue", venueId: r.venueId });
    }
    return { reviews, legacy };
  });
}

/** Route 331 (new). */
export function getReviewSummary(): Promise<Attempt<ReviewSummary>> {
  return attempt(async () => {
    const o = obj(await adminApiCall<unknown>("/v1/admin/reviews/summary", { query: { targetType: "all" } }));
    const d = obj(o.distribution);
    return {
      average: num(o.average),
      count: num(o.count) ?? 0,
      averageDelta30d: num(o.averageDelta30d),
      distribution: { 5: num(d["5"]) ?? 0, 4: num(d["4"]) ?? 0, 3: num(d["3"]) ?? 0, 2: num(d["2"]) ?? 0, 1: num(d["1"]) ?? 0 },
      bySource: arr(o.bySource)
        .map((x) => {
          const s: Obj = obj(x);
          const source = str(s.source);
          const average = num(s.average);
          const count = num(s.count);
          return source && (SOURCES as string[]).includes(source) && average !== null && count !== null ? { source: source as ReviewSource, average, count } : null;
        })
        .filter((x): x is ReviewSummary["bySource"][number] => x !== null),
      toAnswer: num(o.toAnswer) ?? 0,
      replyRate: num(o.replyRate),
      fiveStarShare: num(o.fiveStarShare),
      lowStarShare: num(o.lowStarShare),
      byEvent: arr(o.byEvent)
        .map((x) => {
          const e = obj(x);
          const eventId = str(e.eventId);
          const average = num(e.average);
          return eventId && average !== null ? { eventId, title: str(e.title) ?? "—", count: num(e.count) ?? 0, average } : null;
        })
        .filter((x): x is ReviewSummary["byEvent"][number] => x !== null),
    };
  });
}

/** The same numbers, computed from the list while route 331 is missing. */
export function summarize(list: Review[]): ReviewSummary {
  const distribution: ReviewSummary["distribution"] = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of list) distribution[r.rating as 1 | 2 | 3 | 4 | 5] += 1;
  const count = list.length;
  const avg = (l: Review[]) => (l.length ? l.reduce((s, r) => s + r.rating, 0) / l.length : null);
  const own = list.filter((r) => r.source === "gooswing");
  const toAnswer = own.filter((r) => r.canReply && !r.reply).length;
  const replied = own.filter((r) => r.reply).length;
  const bySource = SOURCES.map((source) => {
    const l = list.filter((r) => r.source === source);
    return { source, average: avg(l) ?? 0, count: l.length };
  }).filter((s) => s.count > 0);
  const events = new Map<string, { title: string; ratings: number[] }>();
  for (const r of list) {
    if (!r.eventId) continue;
    const e = events.get(r.eventId) ?? { title: r.eventTitle ?? "—", ratings: [] };
    e.ratings.push(r.rating);
    events.set(r.eventId, e);
  }
  const now = Date.now();
  const before = list.filter((r) => Date.parse(r.createdAt) < now - 30 * 86400_000);
  const delta = count >= 5 && before.length >= 5 ? (avg(list) ?? 0) - (avg(before) ?? 0) : null;
  return {
    average: avg(list),
    count,
    averageDelta30d: delta,
    distribution,
    bySource,
    toAnswer,
    replyRate: replied + toAnswer ? replied / (replied + toAnswer) : null,
    fiveStarShare: count ? distribution[5] / count : null,
    lowStarShare: count ? (distribution[1] + distribution[2]) / count : null,
    byEvent: [...events.entries()]
      .map(([eventId, e]) => ({ eventId, title: e.title, count: e.ratings.length, average: e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20),
  };
}

/** Route 335 (new, P3). */
export function getReviewThemes(): Promise<Attempt<Theme[]>> {
  return attempt(async () =>
    items(await adminApiCall<unknown>("/v1/admin/reviews/themes", { query: { targetType: "all" } }))
      .map((x) => {
        const o = obj(x);
        const key = str(o.key);
        const label = str(o.label);
        const sentiment = str(o.sentiment);
        return key && label ? { key, label, count: num(o.count) ?? 0, sentiment: sentiment === "negative" || sentiment === "mixed" ? sentiment : "positive" } : null;
      })
      .filter((x): x is Theme => x !== null),
  );
}
