import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { normalizeUploadUrl } from "@/lib/api/uploadUrl";
import { groupEvents, mapEvent, mapGallery, mapRefundPolicy, mapRules, mapTag, mapVerification } from "@/features/venues/api";
import { arr, bool, items, num, obj, rating, str } from "@/features/venues/read";
import type { EventCard, EventGroups, GalleryItem, Tag } from "@/features/venues/types";
import { ORGANIZER_TYPES, type AdminOrganizer, type OrganizerStats, type PartnerVenue } from "./types";

function mapOrganizer(v: unknown): AdminOrganizer {
  const o = obj(v);
  const type = str(o.organizerType);
  const min = num(o.audienceMinAge);
  const legacyRefund = str(o.refundPolicy);
  const img = (x: unknown) => {
    const s = str(x);
    return s ? normalizeUploadUrl(s) : null;
  };
  return {
    id: str(o.id) ?? "",
    name: str(o.name) ?? "",
    slug: str(o.slug),
    tagline: str(o.tagline),
    about: str(o.about),
    logoUrl: img(o.logoUrl),
    coverImageUrl: img(o.coverImageUrl),
    city: str(o.city),
    countryCode: str(o.countryCode),
    otherCities: arr(o.otherCities).map(str).filter((c): c is string => c !== null),
    email: str(o.email),
    phone: str(o.phone),
    websiteUrl: str(o.websiteUrl),
    instagramHandle: str(o.instagramHandle),
    tiktokHandle: str(o.tiktokHandle),
    facebookHandle: str(o.facebookHandle),
    snapchatHandle: str(o.snapchatHandle),
    youtubeHandle: str(o.youtubeHandle),
    twitterHandle: str(o.twitterHandle),
    soundcloudHandle: str(o.soundcloudHandle),
    organizerType: (ORGANIZER_TYPES as readonly string[]).includes(type ?? "") ? (type as AdminOrganizer["organizerType"]) : null,
    audienceMinAge: min === 18 || min === 21 ? min : null,
    establishedYear: num(o.establishedYear),
    defaultRefundPolicy: mapRefundPolicy(o.defaultRefundPolicy) ?? (legacyRefund ? { kind: "custom", details: legacyRefund } : null),
    hasNewFields: "organizerType" in o || "otherCities" in o || "defaultRefundPolicy" in o,
    customPolicies: mapRules(o.customPolicies) ?? [],
    verificationStatus: mapVerification(o.verificationStatus) ?? (o.isVerified === true ? "verified" : null),
    verifiedAt: str(o.verifiedAt),
    isActive: bool(o.isActive) ?? true,
  };
}

/** EXT route 66. */
export function getOrganizer(): Promise<Attempt<AdminOrganizer>> {
  return attempt(async () => mapOrganizer(await adminApiCall<unknown>("/v1/admin/organizer")));
}

/** Route 292 (new). */
export function getOrganizerStats(): Promise<Attempt<OrganizerStats>> {
  return attempt(async () => {
    const o = obj(await adminApiCall<unknown>("/v1/admin/organizer/stats"));
    return {
      eventCount: num(o.eventCount),
      upcomingEventsCount: num(o.upcomingEventsCount),
      totalAttendees: num(o.totalAttendees),
      rating: rating(o.rating),
      followerCount: num(o.followerCount),
      followerGrowthPct30d: num(o.followerGrowthPct30d),
      pageViews30d: num(o.pageViews30d),
      partnerVenueCount: num(o.partnerVenueCount),
      teamMemberCount: num(o.teamMemberCount),
      eventsSinceYear: num(o.eventsSinceYear),
    };
  });
}

/** Route 75, grouped live / upcoming / past. Also returns the flat list for fallback stats. */
export function getOrganizerEvents(): Promise<Attempt<{ groups: EventGroups; all: EventCard[] }>> {
  return attempt(async () => {
    const all = items(await adminApiCall<unknown>("/v1/admin/events"))
      .map(mapEvent)
      .filter((e): e is EventCard => e !== null);
    return { groups: groupEvents(all), all };
  });
}

/** Route 68 (live). */
export async function getOrganizerGallery(): Promise<GalleryItem[] | null> {
  const r = await attempt(async () => mapGallery(await adminApiCall<unknown>("/v1/admin/organizer/gallery")));
  return r.status === "ok" ? r.data : null;
}

/** Route 71 (live). */
export async function getOrganizerTags(): Promise<Tag[] | null> {
  const r = await attempt(async () => items(await adminApiCall<unknown>("/v1/admin/organizer/tags")).map(mapTag).filter((t): t is Tag => t !== null));
  return r.status === "ok" ? r.data : null;
}

/** Route 280 (new): "Where we play". */
export function getPartnerVenues(): Promise<Attempt<PartnerVenue[]>> {
  return attempt(async () =>
    items(await adminApiCall<unknown>("/v1/admin/partner-venues"))
      .map((x) => {
        const o = obj(x);
        const v = obj(o.venue);
        const id = str(v.id);
        if (!id) return null;
        return {
          id,
          name: str(v.name) ?? "—",
          venueType: str(v.venueType),
          area: str(v.area),
          city: str(v.city),
          logoUrl: str(v.logoUrl),
          coverImageUrl: str(v.coverImageUrl),
          eventsCount: num(o.eventsCount),
          nextEventAt: str(o.nextEventAt),
        };
      })
      .filter((v): v is PartnerVenue => v !== null),
  );
}
