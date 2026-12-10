import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { personName } from "@/workspace/names";
import { arr, bool, items, num, obj, rating, str, type Obj } from "./read";
import type {
  AdminVenue,
  EventCard,
  EventGroups,
  GalleryItem,
  HostingRequest,
  OpeningException,
  OpeningHour,
  RefundPolicy,
  Tag,
  TeamPreview,
  VenueStats,
  VerificationState,
} from "./types";

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export function mapTag(v: unknown): Tag | null {
  const o = obj(v);
  const id = str(o.id);
  const label = str(o.label);
  if (!id || !label) return null;
  return { id, label, slug: str(o.slug) ?? id, type: str(o.type) ?? "" };
}

function mapHours(v: unknown): OpeningHour[] | null {
  if (!Array.isArray(v)) return null;
  return v
    .map((h) => {
      const o = obj(h);
      const day = num(o.day);
      const opens = str(o.opens);
      const closes = str(o.closes);
      return day !== null && opens && closes ? { day, opens, closes } : null;
    })
    .filter((h): h is OpeningHour => h !== null);
}

function mapExceptions(v: unknown): OpeningException[] | null {
  if (!Array.isArray(v)) return null;
  return v
    .map((x) => {
      const o = obj(x);
      const date = str(o.date);
      if (!date) return null;
      return { date, closedAllDay: o.closedAllDay !== false, opens: str(o.opens), closes: str(o.closes), reason: str(o.reason) };
    })
    .filter((x): x is OpeningException => x !== null);
}

export function mapRefundPolicy(v: unknown): RefundPolicy | null {
  const o = obj(v);
  const kind = str(o.kind);
  if (kind !== "goswing_standard" && kind !== "none" && kind !== "until_48h" && kind !== "custom") return null;
  return { kind, details: str(o.details) };
}

export function mapRules(v: unknown) {
  if (!Array.isArray(v)) return null;
  return v
    .map((r) => {
      const o = obj(r);
      const title = str(o.title);
      return title ? { title, description: str(o.description) ?? "" } : null;
    })
    .filter((r): r is { title: string; description: string } => r !== null);
}

export function mapVerification(v: unknown): VerificationState | null {
  const s = str(v);
  return s === "needed" || s === "pending" || s === "review" || s === "in_review" || s === "verified" || s === "rejected" ? s : null;
}

export function mapVenue(v: unknown): AdminVenue {
  const o = obj(v);
  const google = o.google ? obj(o.google) : null;
  return {
    id: str(o.id) ?? "",
    name: str(o.name) ?? "",
    venueType: str(o.venueType),
    priceLevel: num(o.priceLevel),
    capacity: num(o.capacity),
    minAge: num(o.minAge),
    entryPolicy: str(o.entryPolicy),
    freeAccess: o.freeAccess === true,
    description: str(o.description),
    logoUrl: str(o.logoUrl),
    coverImageUrl: str(o.coverImageUrl),
    addressLine1: str(o.addressLine1),
    area: str(o.area),
    postalCode: str(o.postalCode),
    city: str(o.city),
    region: str(o.region),
    countryCode: str(o.countryCode),
    lat: num(o.lat),
    lng: num(o.lng),
    timezone: str(o.timezone),
    entranceNote: str(o.entranceNote),
    phone: str(o.phone),
    email: str(o.email),
    websiteUrl: str(o.websiteUrl),
    instagramHandle: str(o.instagramHandle),
    tiktokHandle: str(o.tiktokHandle),
    facebookHandle: str(o.facebookHandle),
    snapchatHandle: str(o.snapchatHandle),
    youtubeHandle: str(o.youtubeHandle),
    twitterHandle: str(o.twitterHandle),
    googlePlaceId: str(o.googlePlaceId),
    tags: Array.isArray(o.tags) ? o.tags.map(mapTag).filter((t): t is Tag => t !== null) : null,
    openingHours: mapHours(o.openingHours),
    openingExceptions: mapExceptions(o.openingExceptions),
    openNow: bool(o.openNow),
    closesAt: str(o.closesAt),
    opensAt: str(o.opensAt),
    refundPolicy: mapRefundPolicy(o.refundPolicy),
    customPolicies: mapRules(o.customPolicies),
    google: google ? { connected: google.connected === true, syncedAt: str(google.syncedAt), lastSyncStatus: str(google.lastSyncStatus) } : null,
    externalRatings: Array.isArray(o.externalRatings)
      ? o.externalRatings
          .map((x) => {
            const r = obj(x);
            const source = str(r.source);
            const average = num(r.average);
            const count = num(r.count);
            return source && average !== null && count !== null ? { source, average, count, syncedAt: str(r.syncedAt) } : null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
      : null,
    rating: rating(o.rating),
    followerCount: num(o.followerCount),
    upcomingEventsCount: num(o.upcomingEventsCount),
    verificationStatus: mapVerification(o.verificationStatus),
    verifiedAt: str(o.verifiedAt),
    isActive: o.isActive !== false,
    deactivatedAt: str(o.deactivatedAt),
  };
}

function mapStats(v: unknown): VenueStats {
  const o = obj(v);
  const rate = rating(o.rating) ?? (num(o.reviewScore) !== null ? { average: num(o.reviewScore)!, count: num(o.reviewCount) ?? 0 } : null);
  return {
    eventCount: num(o.eventCount),
    upcomingEventsCount: num(o.upcomingEventsCount),
    totalAttendees: num(o.totalAttendees),
    rating: rate,
    ratingAll: rating(o.ratingAll),
    ratingSources: arr(o.ratingSources)
      .map((x) => {
        const r = obj(x);
        const source = str(r.source);
        const average = num(r.average);
        const count = num(r.count);
        return source && average !== null && count !== null ? { source, average, count } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
    followerCount: num(o.followerCount),
    followerGrowthPct30d: num(o.followerGrowthPct30d),
    pageViews30d: num(o.pageViews30d),
    teamMemberCount: num(o.teamMemberCount),
    staffOnTonightCount: num(o.staffOnTonightCount),
  };
}

export function mapEvent(v: unknown): EventCard | null {
  const o = obj(v);
  const id = str(o.id);
  const startsAt = str(o.startsAt);
  if (!id || !startsAt) return null;
  const venue = obj(o.venue);
  return {
    id,
    title: str(o.title) ?? "—",
    heroImageUrl: str(o.heroImageUrl),
    startsAt,
    endsAt: str(o.endsAt),
    status: str(o.status) ?? "",
    displayStatus: str(o.displayStatus),
    ticketsSold: num(o.ticketsSold),
    capacity: num(o.capacity),
    checkedInCount: num(o.checkedInCount),
    reviewScore: num(o.reviewScore),
    attendeeCount: num(o.attendeeCount),
    organizerName: str(o.organizerName),
    isGuestEvent: o.isGuestEvent === true,
    venueName: str(venue.name) ?? str(o.venueName),
    venueCity: str(venue.city) ?? str(o.venueCity),
    venueApprovalStatus: str(o.venueApprovalStatus),
  };
}

const mapEvents = (v: unknown) => arr(v).map(mapEvent).filter((e): e is EventCard => e !== null);

/** Split a flat event list into live / upcoming / past (route 75 has no grouping). */
export function groupEvents(list: EventCard[], now = Date.now()): EventGroups {
  const live: EventCard[] = [];
  const upcoming: EventCard[] = [];
  const past: EventCard[] = [];
  for (const e of list) {
    if (e.status === "draft" || e.status === "cancelled" || e.displayStatus === "cancelled") continue;
    const start = Date.parse(e.startsAt);
    const end = e.endsAt ? Date.parse(e.endsAt) : start + 6 * 3600_000;
    if (e.status === "live" || e.displayStatus === "live" || (start <= now && end > now)) live.push(e);
    else if (end <= now || e.status === "completed") past.push(e);
    else upcoming.push(e);
  }
  upcoming.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  past.sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  return { live, upcoming, past };
}

export function mapGalleryItem(v: unknown): GalleryItem | null {
  const o = obj(v);
  const id = str(o.id);
  const url = str(o.url);
  if (!id || !url) return null;
  return { id, url, mediaType: o.mediaType === "video" ? "video" : "image", thumbnailUrl: str(o.thumbnailUrl), durationSec: num(o.durationSec), caption: str(o.caption) };
}

export const mapGallery = (v: unknown) => items(v).map(mapGalleryItem).filter((g): g is GalleryItem => g !== null);

function mapHostingRequest(v: unknown): HostingRequest | null {
  const o = obj(v);
  const id = str(o.id);
  if (!id) return null;
  const ev = o.event ? obj(o.event) : null;
  const org = obj(o.organizer);
  const venue = obj(o.venue);
  return {
    id,
    status: str(o.status) ?? "pending",
    eventTitle: ev ? str(ev.title) : null,
    eventId: ev ? str(ev.id) : null,
    heroImageUrl: ev ? str(ev.heroImageUrl) : null,
    startsAt: str(o.startsAt),
    organizerName: str(org.name) ?? "—",
    organizerLogoUrl: str(org.logoUrl),
    venueName: str(venue.name),
    expectedGuests: num(o.expectedGuests),
    message: str(o.message),
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/** Route 81 (the workspace list includes inactive venues). */
export function listVenues(): Promise<Attempt<AdminVenue[]>> {
  return attempt(async () => {
    const res = await adminApiCall<unknown>("/v1/admin/venues", { query: { includeInactive: true } });
    return items(res).map(mapVenue).filter((v) => v.id);
  });
}

/** Route 83. */
export function getVenue(id: string): Promise<Attempt<AdminVenue>> {
  return attempt(async () => mapVenue(await adminApiCall<unknown>(`/v1/admin/venues/${encodeURIComponent(id)}`)));
}

/** Route 86. */
export function getVenueStats(id: string): Promise<Attempt<VenueStats>> {
  return attempt(async () => mapStats(await adminApiCall<unknown>(`/v1/admin/venues/${encodeURIComponent(id)}/stats`)));
}

/** Route 87 (already grouped by the server). */
export function getVenueEvents(id: string): Promise<Attempt<EventGroups>> {
  return attempt(async () => {
    const o = obj(await adminApiCall<unknown>(`/v1/admin/venues/${encodeURIComponent(id)}/events`));
    return { live: mapEvents(o.live), upcoming: mapEvents(o.upcoming), past: mapEvents(o.past) };
  });
}

/**
 * Route 284 (per-venue gallery). While it is not deployed, the venue's photos
 * are the partner's gallery (route 68, Phase 4 § L.3), so read that instead.
 */
export async function getVenueGallery(id: string): Promise<{ source: "venue" | "partner"; items: GalleryItem[] } | null> {
  const own = await attempt(async () => mapGallery(await adminApiCall<unknown>(`/v1/admin/venues/${encodeURIComponent(id)}/gallery`)));
  if (own.status === "ok") return { source: "venue", items: own.data };
  if (own.status !== "missing") return null;
  const shared = await attempt(async () => mapGallery(await adminApiCall<unknown>("/v1/admin/organizer/gallery")));
  return shared.status === "ok" ? { source: "partner", items: shared.data } : null;
}

/** Route 275, incoming pending requests + the counts. */
export function listHostingRequests(): Promise<Attempt<{ items: HostingRequest[]; pending: number }>> {
  return attempt(async () => {
    const res = obj(await adminApiCall<unknown>("/v1/admin/hosting-requests", { query: { direction: "incoming", status: "pending" } }));
    const list = items(res).map(mapHostingRequest).filter((r): r is HostingRequest => r !== null && r.status === "pending");
    const pending = num(obj(res.counts).pending) ?? list.length;
    return { items: list, pending };
  });
}

/** Route 73 for the given tag types (the catalog of chips). */
export async function getTagCatalog(types: string[]): Promise<Record<string, Tag[]> | null> {
  const results = await Promise.all(
    types.map((type) => attempt(async () => items(await adminApiCall<unknown>("/v1/admin/tags", { query: { type } })).map(mapTag).filter((t): t is Tag => t !== null))),
  );
  if (results.every((r) => r.status !== "ok")) return null;
  const out: Record<string, Tag[]> = {};
  types.forEach((type, i) => {
    const r = results[i];
    out[type] = r?.status === "ok" ? r.data : [];
  });
  return out;
}

/** Route 109, for the "Team" card (avatars + count). */
export async function getTeamPreview(): Promise<TeamPreview | null> {
  const r = await attempt(() => adminApiCall<unknown>("/v1/admin/team"));
  if (r.status !== "ok") return null;
  const list = items(r.data).map((m) => {
    const o: Obj = obj(m);
    return { name: personName(str(o.displayName), str(o.userId)) ?? str(o.email) ?? "?", avatarUrl: str(o.avatarUrl) };
  });
  return { count: list.length, members: list };
}
