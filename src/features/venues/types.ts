/**
 * Venue shapes used by the workspace (Phase 5 § I.1, AdminVenue).
 * Every Phase 5 field is optional on read: the live server (Phase 3/4) does
 * not send them yet, and the screens hide what is missing.
 */

export type OpeningHour = { day: number; opens: string; closes: string };
export type OpeningException = { date: string; closedAllDay: boolean; opens: string | null; closes: string | null; reason: string | null };
export type RefundPolicyKind = "goswing_standard" | "none" | "until_48h" | "custom";
export type RefundPolicy = { kind: RefundPolicyKind; details: string | null };
export type HouseRule = { title: string; description: string };
export type Tag = { id: string; label: string; slug: string; type: string };
export type ExternalRating = { source: string; average: number; count: number; syncedAt: string | null };
export type VerificationState = "needed" | "pending" | "review" | "in_review" | "verified" | "rejected";

export type AdminVenue = {
  id: string;
  name: string;
  venueType: string | null;
  priceLevel: number | null;
  capacity: number | null;
  minAge: number | null;
  entryPolicy: string | null;
  freeAccess: boolean;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  addressLine1: string | null;
  area: string | null;
  postalCode: string | null;
  city: string | null;
  region: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  entranceNote: string | null;
  phone: string | null;
  email: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  tiktokHandle: string | null;
  facebookHandle: string | null;
  snapchatHandle: string | null;
  youtubeHandle: string | null;
  twitterHandle: string | null;
  googlePlaceId: string | null;
  tags: Tag[] | null;
  openingHours: OpeningHour[] | null;
  openingExceptions: OpeningException[] | null;
  openNow: boolean | null;
  closesAt: string | null;
  opensAt: string | null;
  refundPolicy: RefundPolicy | null;
  customPolicies: HouseRule[] | null;
  google: { connected: boolean; syncedAt: string | null; lastSyncStatus: string | null } | null;
  externalRatings: ExternalRating[] | null;
  rating: { average: number; count: number } | null;
  followerCount: number | null;
  upcomingEventsCount: number | null;
  verificationStatus: VerificationState | null;
  verifiedAt: string | null;
  isActive: boolean;
  deactivatedAt: string | null;
};

export type VenueStats = {
  eventCount: number | null;
  upcomingEventsCount: number | null;
  totalAttendees: number | null;
  rating: { average: number; count: number } | null;
  ratingAll: { average: number; count: number } | null;
  ratingSources: { source: string; average: number; count: number }[];
  followerCount: number | null;
  followerGrowthPct30d: number | null;
  pageViews30d: number | null;
  teamMemberCount: number | null;
  staffOnTonightCount: number | null;
};

export type GalleryItem = { id: string; url: string; mediaType: "image" | "video"; thumbnailUrl: string | null; durationSec: number | null; caption: string | null };

export type EventCard = {
  id: string;
  title: string;
  heroImageUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  status: string;
  displayStatus: string | null;
  ticketsSold: number | null;
  capacity: number | null;
  checkedInCount: number | null;
  reviewScore: number | null;
  attendeeCount: number | null;
  organizerName: string | null;
  isGuestEvent: boolean;
  venueName: string | null;
  venueCity: string | null;
  venueApprovalStatus: string | null;
};

export type EventGroups = { live: EventCard[]; upcoming: EventCard[]; past: EventCard[] };

export type HostingRequest = {
  id: string;
  status: string;
  eventTitle: string | null;
  eventId: string | null;
  heroImageUrl: string | null;
  startsAt: string | null;
  organizerName: string;
  organizerLogoUrl: string | null;
  venueName: string | null;
  expectedGuests: number | null;
  message: string | null;
};

export type TeamPreview = { count: number; members: { name: string; avatarUrl: string | null }[] };

/** Design categories (venueEdit "Main category") → Phase 5 `venueType` slug. */
export const VENUE_CATEGORIES = ["club", "bar", "rooftop", "jazz_bar", "concert_hall", "restaurant"] as const;
export type VenueCategory = (typeof VENUE_CATEGORIES)[number];

const CATEGORY_ALIASES: Record<string, VenueCategory> = {
  club: "club",
  nightclub: "club",
  "night club": "club",
  discotheque: "club",
  bar: "bar",
  pub: "bar",
  lounge: "bar",
  rooftop: "rooftop",
  "rooftop bar": "rooftop",
  "jazz bar": "jazz_bar",
  jazz_bar: "jazz_bar",
  "concert hall": "concert_hall",
  concert_hall: "concert_hall",
  restaurant: "restaurant",
  brasserie: "restaurant",
  bistro: "restaurant",
};

function fold(v: string) {
  return v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]+/g, " ").trim();
}

/** Stored venueType (slug or legacy label like "Club") → a design category, or null. */
export function toCategory(raw: string | null | undefined): VenueCategory | null {
  if (!raw) return null;
  const k = fold(raw);
  return CATEGORY_ALIASES[k] ?? CATEGORY_ALIASES[k.replace(/ /g, "_")] ?? null;
}

/**
 * A stored venueType that is not a design category, made readable ("beach_club" → "Beach club").
 * The live data has values outside the § D.1 list (e.g. `beach_club`).
 */
export function humanizeType(raw: string | null | undefined): string | null {
  const s = raw?.replace(/[_-]+/g, " ").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : null;
}

export const DAYS = [1, 2, 3, 4, 5, 6, 0] as const; // Monday first; API day 0 = Sunday

/** "23:00" + "05:00" → "23–05". */
export function shortRange(opens: string, closes: string) {
  const s = (t: string) => (t.endsWith(":00") ? t.slice(0, 2) : t);
  return `${s(opens)}–${s(closes)}`;
}

export function socialUrl(kind: "instagram" | "tiktok" | "facebook" | "snapchat" | "youtube" | "twitter" | "soundcloud", handle: string) {
  const h = handle.replace(/^@/, "").trim();
  switch (kind) {
    case "instagram":
      return `https://instagram.com/${h}`;
    case "tiktok":
      return `https://www.tiktok.com/@${h}`;
    case "facebook":
      return `https://facebook.com/${h}`;
    case "snapchat":
      return `https://www.snapchat.com/add/${h}`;
    case "youtube":
      return `https://www.youtube.com/@${h}`;
    case "twitter":
      return `https://x.com/${h}`;
    case "soundcloud":
      return `https://soundcloud.com/${h}`;
  }
}

export function websiteLabel(url: string) {
  return url.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}
