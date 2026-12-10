import type {
  DisplayStatus,
  EventDetail,
  EventListItem,
  EventOverview,
  EventSeries,
  EventStatus,
  MusicSettingsFull,
  PriceOption,
  RefundPolicy,
  RepeatFreq,
  SeriesOccurrence,
  SeriesResult,
  StaffEntry,
  Tier,
  TierKind,
  VenueApproval,
} from "./types";

/* Lenient readers: the API may or may not send each Phase 5 field yet. */
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strs = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === "string");
function oneOf<T extends string>(v: unknown, values: readonly T[]): T | null {
  return typeof v === "string" && (values as readonly string[]).includes(v) ? (v as T) : null;
}

const STATUSES: readonly EventStatus[] = ["draft", "scheduled", "published", "live", "completed", "cancelled"];
const DISPLAY: readonly DisplayStatus[] = ["draft", "scheduled", "on_sale", "live", "ended", "cancelled", "pending_venue", "venue_to_choose", "paused", "sold_out", "not_on_sale"];
const APPROVALS: readonly VenueApproval[] = ["not_needed", "pending", "approved", "declined", "withdrawn", "expired"];
const FREQS: readonly RepeatFreq[] = ["weekly", "biweekly", "monthly"];
const KINDS: readonly TierKind[] = ["guest", "timed", "ga", "drink", "table", "early", "waves", "day", "multi", "vippass", "custom"];

function normStatus(v: unknown): EventStatus {
  const s = typeof v === "string" ? v.toLowerCase() : "";
  if (s === "canceled") return "cancelled";
  return oneOf(s, STATUSES) ?? "draft";
}

/** § G.1 rules, used when the server has no `displayStatus` yet. */
export function deriveDisplayStatus(e: {
  status: EventStatus;
  startsAt: string;
  endsAt: string | null;
  venueApprovalStatus: VenueApproval;
  salesPaused: boolean | null;
  isSoldOut: boolean | null;
  hasPlace: boolean;
  hostPartnerType: string | null;
}, now = Date.now()): DisplayStatus {
  const end = new Date(e.endsAt ?? e.startsAt).getTime();
  if (e.status === "cancelled") return "cancelled";
  if (e.status === "completed" || (Number.isFinite(end) && end <= now)) return "ended";
  if (e.status === "live") return "live";
  if (e.status === "draft") return "draft";
  if (e.status === "scheduled") return "scheduled";
  if (["declined", "withdrawn", "expired"].includes(e.venueApprovalStatus) && !e.hasPlace) return "venue_to_choose";
  if (e.venueApprovalStatus === "pending") return "pending_venue";
  if (e.salesPaused) return "paused";
  if (e.isSoldOut) return "sold_out";
  return "on_sale";
}

function venueRef(r: Raw): EventListItem["venue"] {
  const v = obj(r.venue);
  const name = str(v?.name) ?? str(r.venueName);
  if (!name) return null;
  const id = v ? str(v.id) : str(r.venueId);
  return {
    id,
    name,
    city: str(v?.city) ?? str(r.venueCity),
    registered: bool(v?.registered) ?? id !== null,
    googlePlaceId: str(v?.googlePlaceId) ?? str(r.googlePlaceId),
  };
}

function seriesOf(r: Raw): EventListItem["series"] {
  const s = obj(r.series) ?? obj(r.recurrence);
  const freq = oneOf(s?.freq, FREQS);
  if (!s || !freq) return null;
  return { freq, seriesId: str(s.seriesId), nextOccurrenceStartsAt: str(s.nextOccurrenceStartsAt) };
}

export function normalizeListItem(raw: unknown): EventListItem {
  const r = obj(raw) ?? {};
  const status = normStatus(r.status);
  const startsAt = str(r.startsAt) ?? new Date(0).toISOString();
  const endsAt = str(r.endsAt);
  const venue = venueRef(r);
  const venueApprovalStatus = oneOf(r.venueApprovalStatus, APPROVALS) ?? "not_needed";
  const salesPaused = bool(r.salesPaused);
  const display =
    oneOf(r.displayStatus, DISPLAY) ??
    deriveDisplayStatus({ status, startsAt, endsAt, venueApprovalStatus, salesPaused, isSoldOut: bool(r.isSoldOut), hasPlace: venue !== null, hostPartnerType: str(r.hostPartnerType) });
  const lineup = arr(r.lineupPreview).map((x) => str(obj(x)?.name)).filter((x): x is string => !!x);
  return {
    id: str(r.id) ?? "",
    title: str(r.title) ?? "",
    heroImageUrl: str(r.heroImageUrl),
    startsAt,
    endsAt,
    status,
    displayStatus: display,
    publishAt: str(r.publishAt),
    updatedAt: str(r.updatedAt) ?? str(r.createdAt),
    salesPaused,
    ticketsSold: num(r.ticketsSold),
    capacity: num(r.capacity),
    reservationCount: num(r.reservationCount) ?? 0,
    songSuggestionsCount: num(r.songSuggestionsCount) ?? 0,
    checkedInCount: num(r.checkedInCount) ?? 0,
    reviewScore: num(r.reviewScore),
    revenueCents: num(r.revenueCents),
    currency: (str(r.currency) ?? "EUR").trim(),
    venue,
    venueApprovalStatus,
    isGuestEvent: bool(r.isGuestEvent) ?? false,
    canEdit: bool(r.canEdit) ?? !(bool(r.isGuestEvent) ?? false),
    organizerName: str(r.organizerName),
    series: seriesOf(r),
    slug: str(r.slug) ?? str(r.externalId),
    artistNames: lineup,
  };
}

function priceOpt(v: unknown): PriceOption | null {
  const o = obj(v);
  const mode = oneOf(o?.mode, ["fixed", "pct"] as const);
  const value = num(o?.value);
  return o && mode && value !== null ? { mode, value } : null;
}

export function normalizeTier(raw: unknown): Tier {
  const r = obj(raw) ?? {};
  const priceCents = num(r.priceCents) ?? 0;
  const isFree = bool(r.isFree) ?? priceCents === 0;
  const drinks = obj(r.drinks);
  const dType = oneOf(drinks?.type, ["glass", "bucket", "bottle"] as const);
  const gp = obj(r.groupPack);
  const gpOpt = priceOpt(gp);
  return {
    id: str(r.id) ?? "",
    kind: oneOf(r.kind, KINDS) ?? (isFree ? "guest" : "ga"),
    name: str(r.name) ?? "",
    description: str(r.description),
    priceCents,
    doorPriceCents: num(r.doorPriceCents),
    salePriceCents: num(r.salePriceCents),
    currency: (str(r.currency) ?? "EUR").trim(),
    capacity: num(r.capacity),
    soldCount: num(r.soldCount),
    isFree,
    freeForLadies: bool(r.freeForLadies) ?? false,
    benefits: strs(r.benefits),
    salesStartAt: str(r.salesStartAt),
    salesEndAt: str(r.salesEndAt),
    salesEndAfterQty: num(r.salesEndAfterQty),
    opensNextOnEnd: bool(r.opensNextOnEnd) ?? true,
    validUntil: str(r.validUntil),
    drinks: dType ? { type: dType, count: num(drinks?.count), kinds: strs(drinks?.kinds), description: str(drinks?.description) } : null,
    admitsCount: num(r.admitsCount) ?? 1,
    qrMode: oneOf(r.qrMode, ["group", "per_guest"] as const) ?? "per_guest",
    waves: arr(r.waves).map((w) => {
      const x = obj(w) ?? {};
      return {
        id: str(x.id),
        name: str(x.name) ?? "",
        priceCents: num(x.priceCents) ?? 0,
        capacity: num(x.capacity) ?? 0,
        soldCount: num(x.soldCount) ?? 0,
        status: oneOf(x.status, ["sold_out", "on_sale", "upcoming"] as const),
      };
    }),
    validDays: strs(r.validDays),
    zones: strs(r.zones),
    studentPrice: priceOpt(r.studentPrice),
    fastTrack: bool(r.fastTrack) ?? false,
    groupPack: gp && gpOpt ? { ...gpOpt, size: num(gp.size) ?? 2 } : null,
    duo: priceOpt(r.duo),
    revenueCents: num(r.revenueCents),
    isOnSale: bool(r.isOnSale),
    seriesTierKey: str(r.seriesTierKey),
  };
}

function musicOf(root: Raw, event: Raw): MusicSettingsFull | null {
  const m = obj(root.musicSettings) ?? obj(event.musicSettings) ?? ("musicMode" in event ? event : null);
  if (!m) return null;
  const perUser = num(m.suggestionsPerUser);
  return {
    musicMode: oneOf(m.musicMode, ["none", "suggest", "vote", "both"] as const) ?? "suggest",
    suggestionsCloseAt: str(m.suggestionsCloseAt),
    suggestionsPerUser: perUser ? Math.min(10, Math.max(1, Math.round(perUser))) : 3,
    votingRequiresTicket: bool(m.votingRequiresTicket) ?? false,
    votingOpens: oneOf(m.votingOpens, ["live", "at_time", "on_publish"] as const) ?? "on_publish",
    votingOpensAt: str(m.votingOpensAt),
    managedBy: oneOf(m.managedBy, ["artist", "team", "both"] as const) ?? "both",
  };
}

function refund(v: unknown): RefundPolicy | null {
  const o = obj(v);
  const kind = oneOf(o?.kind, ["goswing_standard", "none", "until_48h", "custom"] as const);
  return kind ? { kind, details: str(o?.details) } : null;
}

/** Route 76 → EventDetail. `event` fields win, then the response root. */
export function normalizeDetail(raw: unknown): EventDetail {
  const root = obj(raw) ?? {};
  const e = obj(root.event) ?? root;
  const merged: Raw = { ...e };
  // Route 76 sends a short `event.venue` ({id, name, city, registered, googlePlaceId}) and the full
  // venue (address, capacity, venueType, location, timezone) at the response root: read both.
  const ev = obj(e.venue);
  const rv = e === root ? null : obj(root.venue);
  const v = ev || rv ? { ...(rv ?? {}), ...(ev ?? {}) } : null;
  if (v && !obj(merged.venue)) merged.venue = v;
  const base = normalizeListItem(merged);
  const loc = obj(v?.location);
  const o = obj(e.organizer) ?? obj(root.organizer);
  const rec = obj(e.recurrence) ?? obj(root.recurrence);
  const recFreq = oneOf(rec?.freq, FREQS);
  const hr = obj(e.hostingRequest) ?? obj(root.hostingRequest);
  const staffRaw = e.staff ?? root.staff;
  const tiersRaw = arr(root.ticketTypes).length ? root.ticketTypes : (e.ticketTypes ?? e.ticketTiers);
  const minAge = num(e.minAge);
  return {
    ...base,
    series: base.series ?? (recFreq ? { freq: recFreq, seriesId: str(rec?.seriesId), nextOccurrenceStartsAt: str(rec?.nextOccurrenceStartsAt) } : null),
    description: str(e.description),
    shortDescription: str(e.shortDescription),
    dressCode: str(e.dressCode),
    minAge,
    doorsOpenAt: str(e.doorsOpenAt),
    lastEntryAt: str(e.lastEntryAt),
    visibility: oneOf(e.visibility, ["public", "members"] as const) ?? "public",
    notifyFollowers: bool(e.notifyFollowers) ?? false,
    refundPolicy: refund(e.refundPolicy),
    effectiveRefundPolicy: refund(e.effectiveRefundPolicy),
    waitlistEnabled: bool(e.waitlistEnabled) ?? false,
    sharingEnabled: bool(e.sharingEnabled) ?? true,
    approvalMode: e.approvalMode === "manual" ? "manual" : "auto",
    payAtVenueEnabled: bool(e.payAtVenueEnabled) ?? false,
    maxTicketsPerOrder: num(e.maxTicketsPerOrder),
    staff: Array.isArray(staffRaw)
      ? staffRaw
          .map((x): StaffEntry | null => {
            const s = obj(x);
            const id = str(s?.memberId);
            const role = oneOf(s?.role, ["entry", "music"] as const);
            return id && role ? { memberId: id, displayName: str(s?.displayName) ?? "", avatarUrl: str(s?.avatarUrl), role } : null;
          })
          .filter((x): x is StaffEntry => x !== null)
      : null,
    doorNotes: str(e.doorNotes),
    musicSettings: musicOf(root, e),
    recurrence: recFreq ? { freq: recFreq, until: str(rec?.until), seriesId: str(rec?.seriesId), nextOccurrenceStartsAt: str(rec?.nextOccurrenceStartsAt) } : null,
    eventDays: strs(e.eventDays),
    tiers: arr(tiersRaw).map(normalizeTier),
    tagIds: strs(root.tagIds).length ? strs(root.tagIds) : strs(e.tagIds),
    tags: strs(e.tags),
    policies: arr(e.policies)
      .map((p) => obj(p))
      .filter((p): p is Raw => !!p)
      .map((p) => ({ title: str(p.title) ?? "", description: str(p.description) ?? "" })),
    gallery: arr(root.gallery ?? e.gallery ?? e.galleryItems)
      .map((g) => obj(g))
      .filter((g): g is Raw => !!g && !!str(g.url))
      .map((g) => ({ url: str(g.url)!, mediaType: g.mediaType === "video" ? "video" : "image" })),
    hostingRequest: hr && str(hr.id) ? { id: str(hr.id)!, status: str(hr.status) ?? "pending", answeredAt: str(hr.answeredAt) } : null,
    venueDetail: v
      ? {
          id: str(v.id),
          name: str(v.name) ?? base.venue?.name ?? "",
          city: str(v.city),
          addressLine1: str(v.addressLine1),
          postalCode: str(v.postalCode),
          venueType: str(v.venueType),
          capacity: num(v.capacity),
          lat: num(loc?.lat) ?? num(v.lat),
          lng: num(loc?.lng) ?? num(v.lng),
          registered: bool(v.registered) ?? str(v.id) !== null,
          googlePlaceId: str(v.googlePlaceId),
          timezone: str(v.timezone),
        }
      : base.venue
        ? { id: base.venue.id, name: base.venue.name, city: base.venue.city, addressLine1: str(e.addressLine1), postalCode: null, venueType: null, capacity: null, lat: null, lng: null, registered: base.venue.registered, googlePlaceId: base.venue.googlePlaceId, timezone: null }
        : null,
    organizer: o && str(o.id)
      ? { id: str(o.id)!, name: str(o.name) ?? "", logoUrl: str(o.logoUrl), partnerType: oneOf(o.partnerType, ["venue", "organizer"] as const), city: str(o.city), email: str(o.email) }
      : null,
    publicUrl: str(e.publicUrl),
    organizerId: str(e.organizerId),
    hostPartnerType: oneOf(e.hostPartnerType, ["venue", "organizer"] as const),
  };
}

/** Route 77 → EventOverview. */
export function normalizeOverview(raw: unknown): EventOverview {
  const r = obj(raw) ?? {};
  const split = obj(r.revenueSplit);
  const gl = obj(r.guestList);
  return {
    capacity: num(r.capacity),
    ticketsSold: num(r.ticketsSold) ?? num(r.totalTicketsSold),
    guestList: gl && num(gl.capacity) !== null ? { sold: num(gl.sold) ?? 0, capacity: num(gl.capacity) ?? 0 } : null,
    paidTierCount: num(r.paidTierCount),
    reservationsCount: num(r.reservationsCount) ?? 0,
    songSuggestionsCount: num(r.songSuggestionsCount) ?? 0,
    votesCount: num(r.votesCount),
    checkedInCount: num(r.checkedInCount) ?? 0,
    reviewScore: num(r.reviewScore),
    reviewCount: num(r.reviewCount) ?? 0,
    revenueCents: num(split?.grossCents) ?? num(r.totalRevenueCents),
    onlineCents: num(split?.onlineCents),
    doorCents: num(split?.doorCents),
    currency: (str(split?.currency) ?? str(r.currency) ?? "EUR").trim(),
    breakdown: arr(r.ticketSalesBreakdown).map((b) => {
      const x = obj(b) ?? {};
      return {
        ticketTypeId: str(x.ticketTypeId),
        name: str(x.ticketTypeName) ?? "",
        ticketsSold: num(x.ticketsSold) ?? 0,
        capacity: num(x.capacity),
        revenueCents: num(x.revenueCents),
      };
    }),
  };
}

/** Route 271 → EventSeries. `null` when the answer has no usable frequency. */
export function normalizeSeries(raw: unknown, fallbackId: string): EventSeries | null {
  const r = obj(raw) ?? {};
  const s = obj(r.series) ?? r;
  const freq = oneOf(s.freq, FREQS);
  if (!freq) return null;
  const occurrences = arr(s.occurrences)
    .map((x): SeriesOccurrence | null => {
      const o = obj(x);
      const eventId = str(o?.eventId) ?? str(o?.id);
      const startsAt = str(o?.startsAt);
      if (!o || !eventId || !startsAt) return null;
      const status = normStatus(o.status);
      return {
        eventId,
        index: num(o.index),
        startsAt,
        status,
        displayStatus:
          oneOf(o.displayStatus, DISPLAY) ??
          deriveDisplayStatus({ status, startsAt, endsAt: str(o.endsAt), venueApprovalStatus: "not_needed", salesPaused: null, isSoldOut: null, hasPlace: true, hostPartnerType: null }),
        ticketsSold: num(o.ticketsSold),
      };
    })
    .filter((x): x is SeriesOccurrence => x !== null)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const until = str(s.until);
  return {
    seriesId: str(s.seriesId) ?? fallbackId,
    freq,
    until: until && /^\d{4}-\d{2}-\d{2}/.test(until) ? until.slice(0, 10) : null,
    isStopped: bool(s.isStopped) ?? false,
    generatedUntil: str(s.generatedUntil),
    occurrences,
  };
}

/** Route 272 `{updated, skipped, deleted}` or route 273 `{deletedEventIds, keptEventIds}` → SeriesResult. */
export function normalizeSeriesResult(raw: unknown): SeriesResult {
  const r = obj(raw) ?? {};
  const skipped = arr(r.skipped)
    .map((x) => {
      if (typeof x === "string") return { eventId: x, reason: "" };
      const o = obj(x);
      const eventId = str(o?.eventId);
      return eventId ? { eventId, reason: str(o?.reason) ?? str(o?.code) ?? "" } : null;
    })
    .filter((x): x is { eventId: string; reason: string } => x !== null);
  return {
    updated: strs(r.updated),
    skipped,
    deleted: [...strs(r.deleted), ...strs(r.deletedEventIds)],
    kept: [...strs(r.kept), ...strs(r.keptEventIds)],
  };
}
