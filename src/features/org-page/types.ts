import type { HouseRule, RefundPolicy, VerificationState } from "@/features/venues/types";

export const ORGANIZER_TYPES = ["collective", "promoter", "artist", "label", "festival", "association", "student_union", "brand", "other"] as const;
export type OrganizerType = (typeof ORGANIZER_TYPES)[number];

/** Route 66 with the Phase 5 § I.9 fields (all optional on read). */
export type AdminOrganizer = {
  id: string;
  name: string;
  slug: string | null;
  tagline: string | null;
  about: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  city: string | null;
  countryCode: string | null;
  otherCities: string[];
  email: string | null;
  phone: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  tiktokHandle: string | null;
  facebookHandle: string | null;
  snapchatHandle: string | null;
  youtubeHandle: string | null;
  twitterHandle: string | null;
  soundcloudHandle: string | null;
  organizerType: OrganizerType | null;
  audienceMinAge: 18 | 21 | null;
  establishedYear: number | null;
  defaultRefundPolicy: RefundPolicy | null;
  /** The server sends the § I.9 fields (else the form keeps them read-only). */
  hasNewFields: boolean;
  customPolicies: HouseRule[];
  verificationStatus: VerificationState | null;
  verifiedAt: string | null;
  isActive: boolean;
};

export type OrganizerStats = {
  eventCount: number | null;
  upcomingEventsCount: number | null;
  totalAttendees: number | null;
  rating: { average: number; count: number } | null;
  followerCount: number | null;
  followerGrowthPct30d: number | null;
  pageViews30d: number | null;
  partnerVenueCount: number | null;
  teamMemberCount: number | null;
  eventsSinceYear: number | null;
};

export type PartnerVenue = {
  id: string;
  name: string;
  venueType: string | null;
  area: string | null;
  city: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  eventsCount: number | null;
  nextEventAt: string | null;
};
