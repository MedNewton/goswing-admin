/**
 * Tolerant mappers: the same screen reads the Phase 4 app routes (anonymous,
 * § C.1) or the older `/v1/public/*` routes, whose field names differ
 * (`heroImageUrl`/`imageUrl`, `startsAt`/`startsAtIso`, `venueInfo`/`venue`…).
 * Every field is optional; the UI shows it only when it is sent.
 */
import { htmlToPlainText } from "@/lib/utils/html";
import type {
  City,
  EventCard,
  MediaItem,
  OpeningHours,
  Organizer,
  PlayedVenue,
  RankedVenue,
  Review,
  ReviewPage,
  Tag,
  TicketTier,
  VenueCard,
  VoteList,
} from "./types";

export type Raw = Record<string, unknown>;

export const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : typeof v === "number" ? String(v) : null;

export const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
};

const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);

const API_ORIGIN = (process.env.GOOSWING_API_BASE_URL ?? process.env.NEXT_PUBLIC_GOOSWING_API_BASE_URL ?? "https://web.gooswing.com").replace(/\/+$/, "");

/** Image URL; the API sometimes sends a server-relative path (`/web/image/2796`). */
export const img = (v: unknown): string | null => {
  const s = str(v);
  if (!s) return null;
  if (s.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
  return s.startsWith("/") ? `${API_ORIGIN}${s}` : null;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The app routes send tag slugs (`deep-house`), the public routes labels (`Deep house`). */
const tagLabel = (s: string) => (SLUG.test(s) ? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/-/g, " ") : s);

/** Labels, one per slug: a real label wins over a label rebuilt from its slug. */
function labels(...lists: string[][]): string[] {
  const out = new Map<string, string>();
  for (const x of lists.flat()) {
    const key = slugify(x);
    if (!key) continue;
    const prev = out.get(key);
    if (prev === undefined || (SLUG.test(prev) && !SLUG.test(x))) out.set(key, x);
  }
  return [...out.values()].map(tagLabel);
}

const obj = (v: unknown): Raw | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : null);

/** String list from `["a"]` or `[{ label }]` / `[{ name }]`. */
export const strList = (v: unknown): string[] =>
  Array.isArray(v)
    ? v
        .map((x) => (typeof x === "string" ? x.trim() : (str(obj(x)?.label) ?? str(obj(x)?.name) ?? "")))
        .filter((x): x is string => !!x)
    : [];

/** Lists come back as a bare array, `{ items }` or `{ data }`. */
export function listOf(v: unknown): Raw[] {
  if (Array.isArray(v)) return v.filter((x): x is Raw => !!obj(x));
  const o = obj(v);
  if (o) {
    for (const k of ["items", "data", "results", "events", "venues", "ticketTypes"]) {
      if (Array.isArray(o[k])) return (o[k] as unknown[]).filter((x): x is Raw => !!obj(x));
    }
  }
  return [];
}

export function hasMore(v: unknown): boolean {
  return obj(v)?.hasMore === true;
}

/** Unwraps `{ event: {...} }` / `{ venue: {...} }` envelopes. */
export function unwrap(v: unknown, key: string): Raw {
  const o = obj(v) ?? {};
  return obj(o[key]) ?? o;
}


const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

/** A route param as typed (a malformed `%` sequence is kept as is). */
export function decodeParam(param: string) {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

function rating(r: Raw): { average: number; count: number } | null {
  const o = obj(r.rating);
  const avg = o ? num(o.average) : (num(r.rating) ?? num(r.avgRating));
  const count = o ? num(o.count) : (num(r.reviewCount) ?? num(r.ratingCount));
  return avg !== null && avg > 0 ? { average: avg, count: count ?? 0 } : null;
}

export function mapEvent(r: Raw): EventCard {
  const vi = obj(r.venueInfo) ?? obj(r.venue);
  const loc = obj(vi?.location) ?? obj(r.location);
  const org = obj(r.organizer);
  const price = num(r.fromPriceCents) ?? num(r.minPriceCents) ?? (num(r.basePrice) !== null ? Math.round((num(r.basePrice) ?? 0) * 100) : null);
  const isFree = bool(r.isFree) ?? price === 0;
  const externalId = str(r.externalId);
  const id = str(r.id) ?? externalId ?? "";
  const partyTypes = labels(strList(r.partyTypes));
  const musicStyles = labels(strList(r.musicStyles));
  return {
    id,
    slug: str(r.slug) ?? (externalId && externalId !== id && !isUuid(externalId) ? externalId : null),
    title: str(r.title) ?? "",
    description: htmlToPlainText(str(r.description)),
    imageUrl: img(r.heroImageUrl) ?? img(r.imageUrl) ?? img(r.coverImageUrl),
    startsAt: str(r.startsAt) ?? str(r.startsAtIso),
    endsAt: str(r.endsAt) ?? str(r.endsAtIso),
    doorsOpenAt: str(r.doorsOpenAt),
    status: str(r.status),
    venueId: str(vi?.id) ?? str(r.venueId),
    venueSlug: str(vi?.slug) ?? str(r.venueSlug),
    venueName: str(vi?.name) ?? str(r.venueName) ?? (typeof r.venue === "string" ? str(r.venue) : null),
    venueArea: str(vi?.area) ?? str(r.area),
    venueCity: str(vi?.city) ?? str(r.venueCity) ?? str(r.city),
    venueAddress: str(vi?.addressLine1) ?? str(r.addressLine1),
    venuePostalCode: str(vi?.postalCode) ?? str(r.postalCode),
    venueCountry: str(vi?.countryCode) ?? str(r.countryCode),
    venueRegistered: bool(vi?.registered) ?? !!(str(vi?.id) ?? str(r.venueId)),
    lat: num(loc?.lat) ?? num(vi?.lat) ?? num(r.lat),
    lng: num(loc?.lng) ?? num(vi?.lng) ?? num(r.lng),
    organizerId: str(r.organizerId) ?? str(org?.id),
    organizerSlug: str(r.organizerSlug) ?? str(org?.slug),
    organizerName: str(r.organizerName) ?? (typeof r.organizer === "string" ? str(r.organizer) : str(org?.name)),
    fromPriceCents: isFree ? 0 : price,
    currency: (str(r.currency) ?? "EUR").toUpperCase(),
    isFree,
    partyTypes,
    musicStyles,
    // Route 1/2 send `category` (label) + `categories` (slugs); routes 116–118 send `tags` (labels).
    tags: labels(partyTypes, strList(str(r.category) ? [r.category] : []), strList(r.tags), strList(r.categories), musicStyles),
    musicMode: str(r.musicMode),
    attendeeCount: num(r.attendeeCount),
    minAge: num(r.minAge),
    maxTicketsPerOrder: num(r.maxTicketsPerOrder),
    voteListOpen: r.voteListOpen === true,
    dressCode: str(r.dressCode),
    idRequired: bool(r.idRequired),
    rating: rating(r),
  };
}

export function mapTier(r: Raw, fallbackCurrency = "EUR"): TicketTier {
  const regular = num(r.priceCents) ?? 0;
  const sale = num(r.salePriceCents);
  const effective = sale !== null && sale < regular ? sale : regular;
  const seatsMax = num(r.seatsMax) ?? num(r.capacity);
  return {
    id: str(r.id) ?? "",
    name: str(r.name) ?? "",
    description: str(r.description),
    priceCents: effective,
    regularPriceCents: sale !== null && sale < regular ? regular : null,
    doorPriceCents: num(r.doorPriceCents),
    currency: (str(r.currency) ?? fallbackCurrency).toUpperCase(),
    isFree: bool(r.isFree) ?? effective === 0,
    benefits: strList(r.benefits),
    // 0 means "not limited" on the live API.
    seatsMax: seatsMax && seatsMax > 0 ? seatsMax : null,
    seatsAvailable: seatsMax && seatsMax > 0 ? num(r.seatsAvailable) : null,
    isOnSale: bool(r.isOnSale) ?? true,
    kind: str(r.kind),
    options: listOf(r.options).map((o) => ({ id: str(o.id) ?? "", label: str(o.label) ?? "", peopleCount: num(o.peopleCount), priceCents: num(o.priceCents) })).filter((o) => o.id && o.label),
    allowsGroupBooking: r.allowsGroupBooking === true,
    maxPerOrder: num(r.maxPerOrder),
  };
}

function hours(v: unknown): OpeningHours[] {
  return listOf(v)
    .map((h) => ({ day: num(h.day) ?? -1, opens: str(h.opens) ?? "", closes: str(h.closes) ?? "" }))
    .filter((h) => h.day >= 0 && h.day <= 6 && h.opens && h.closes);
}

export function mapVenue(r: Raw): VenueCard {
  const loc = obj(r.location);
  const next = obj(r.nextEvent);
  const pl = num(r.priceLevel);
  const openingHours = hours(r.openingHours);
  const closesAt = str(r.closesAt);
  const nextOpensAt = str(r.nextOpensAt);
  // Route 128/129 send `openNow: false` for a venue with no hours at all: that is "unknown", not "closed".
  const openNow = bool(r.openNow) === false && openingHours.length === 0 && !closesAt && !nextOpensAt ? null : bool(r.openNow);
  return {
    id: str(r.id) ?? "",
    slug: str(r.slug),
    name: str(r.name) ?? "",
    venueType: str(r.venueType),
    description: htmlToPlainText(str(r.description)),
    addressLine1: str(r.addressLine1) ?? str(r.address),
    area: str(r.area),
    city: str(r.city),
    postalCode: str(r.postalCode),
    countryCode: str(r.countryCode),
    lat: num(r.lat) ?? num(loc?.lat),
    lng: num(r.lng) ?? num(loc?.lng),
    coverImageUrl: img(r.coverImageUrl) ?? img(r.imageUrl),
    logoUrl: img(r.logoUrl),
    priceLevel: pl !== null && pl >= 1 && pl <= 4 ? pl : null,
    phone: str(r.phone),
    websiteUrl: str(r.websiteUrl),
    instagramHandle: str(r.instagramHandle),
    amenities: strList(r.amenities),
    openingHours,
    openingHoursNote: str(r.openingHoursNote),
    openNow,
    closesAt,
    nextOpensAt,
    rating: rating(r),
    followerCount: num(r.followerCount),
    eventsThisWeek: num(r.eventsThisWeek),
    eventsThisMonth: num(r.eventsThisMonth),
    hasEventNow: r.hasEventNow === true,
    partyTypes: labels(strList(r.partyTypes)),
    musicStyles: labels(strList(r.musicStyles)),
    organizerId: str(r.organizerId),
    nextEvent: next && str(next.id) ? { id: str(next.id) ?? "", slug: str(next.slug), title: str(next.title) ?? "", startsAt: str(next.startsAt) } : null,
    minAge: num(r.minAge),
    idRequired: bool(r.idRequired),
    dressCode: str(r.dressCode),
    nearestTransit: str(r.nearestTransit),
    distanceKm: num(r.distanceKm),
  };
}

export function mapRanked(r: Raw, i: number): RankedVenue {
  return { rank: num(r.rank) ?? i + 1, venue: mapVenue(obj(r.venue) ?? r) };
}

export function mapOrganizer(r: Raw): Organizer {
  const stats = obj(r.stats) ?? {};
  const pv = obj(r.primaryVenue);
  return {
    id: str(r.id) ?? str(r.organizerId) ?? "",
    slug: str(r.slug),
    name: str(r.name) ?? "",
    tagline: str(r.tagline),
    about: htmlToPlainText(str(r.about)),
    logoUrl: img(r.logoUrl),
    coverImageUrl: img(r.coverImageUrl),
    establishedYear: num(r.establishedYear),
    isVerified: r.isVerified === true,
    city: str(r.city),
    specialties: strList(r.specialties),
    avgRating: num(stats.avgRating) ?? num(r.avgRating),
    reviewCount: num(stats.reviewCount) ?? num(r.reviewCount),
    eventCount: num(stats.eventCount) ?? num(r.eventCount),
    followerCount: num(stats.followerCount) ?? num(r.followerCount),
    refundPolicy: str(r.refundPolicy),
    cancellationPolicy: str(r.cancellationPolicy),
    partnerType: str(r.partnerType),
    primaryVenue: pv && str(pv.id) ? { id: str(pv.id) ?? "", slug: str(pv.slug), name: str(pv.name) ?? "" } : null,
  };
}

export function mapReviews(v: unknown): ReviewPage {
  const o = obj(v) ?? {};
  const s = obj(o.summary) ?? {};
  const b = obj(s.breakdown) ?? {};
  const items: Review[] = listOf(v).map((r) => {
    const author = obj(r.author);
    const ev = obj(r.event);
    return {
      id: str(r.id) ?? "",
      rating: Math.max(0, Math.min(5, num(r.rating) ?? 0)),
      comment: str(r.comment) ?? "",
      createdAt: str(r.createdAt),
      authorName: str(author?.displayName) ?? str(r.userName) ?? "",
      adminReply: str(r.adminReply),
      eventTitle: str(ev?.title) ?? str(r.eventTitle),
    };
  });
  const average = num(s.average);
  return {
    average: average && average > 0 ? average : null,
    count: num(s.count) ?? items.length,
    breakdown: { 5: num(b["5"]) ?? 0, 4: num(b["4"]) ?? 0, 3: num(b["3"]) ?? 0, 2: num(b["2"]) ?? 0, 1: num(b["1"]) ?? 0 },
    items: items.filter((r) => r.id),
    hasMore: hasMore(v),
  };
}

export function mapVoteList(v: unknown): VoteList {
  const o = obj(v) ?? {};
  return {
    title: str(o.title),
    open: o.open !== false,
    items: listOf(v)
      .map((t) => ({ id: str(t.trackId) ?? str(t.id) ?? "", title: str(t.title) ?? "", artistName: str(t.artistName) ?? "", voteCount: num(t.voteCount) ?? 0, artworkUrl: img(t.artworkUrl) }))
      .filter((t) => t.title)
      .sort((a, b) => b.voteCount - a.voteCount),
  };
}

export function mapMedia(r: Raw): MediaItem | null {
  const url = img(r.url) ?? img(r.imageUrl);
  if (!url) return null;
  return {
    id: str(r.id) ?? url,
    url,
    thumbnailUrl: img(r.thumbnailUrl),
    mediaType: str(r.mediaType) === "video" ? "video" : "image",
    caption: str(r.caption),
  };
}

export function mapPlayedVenue(r: Raw): PlayedVenue | null {
  const name = str(r.name);
  if (!name) return null;
  const id = str(r.id);
  return { id, slug: str(r.slug), name, area: str(r.area), city: str(r.city), registered: bool(r.registered) ?? !!id };
}

export function mapTag(r: Raw): Tag | null {
  const slug = str(r.slug);
  const label = str(r.label);
  return slug && label ? { id: str(r.id) ?? slug, slug, label, type: str(r.type) ?? "" } : null;
}

export function mapCity(r: Raw): City | null {
  const city = str(r.city) ?? str(r.name);
  return city ? { city, eventCount: num(r.eventCount), venueCount: num(r.venueCount) } : null;
}

/** "Deep house" → "deep-house" (compare tag slugs with event labels). */
export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
