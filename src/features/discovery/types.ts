/** View models of the public discovery pages (filled by ./map.ts from any route shape). */

export type EventCard = {
  id: string;
  /** Current slug when the API sends one (route 2 / C.2), else null → links use the id. */
  slug: string | null;
  title: string;
  description: string;
  imageUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  doorsOpenAt: string | null;
  /** published | live | completed | cancelled */
  status: string | null;
  venueId: string | null;
  venueSlug: string | null;
  venueName: string | null;
  venueArea: string | null;
  venueCity: string | null;
  venueAddress: string | null;
  venuePostalCode: string | null;
  venueCountry: string | null;
  /** false when the place is not on GooSwing (no link, § R.3). */
  venueRegistered: boolean;
  lat: number | null;
  lng: number | null;
  organizerId: string | null;
  organizerSlug: string | null;
  organizerName: string | null;
  fromPriceCents: number | null;
  currency: string;
  isFree: boolean;
  partyTypes: string[];
  musicStyles: string[];
  tags: string[];
  musicMode: string | null;
  attendeeCount: number | null;
  minAge: number | null;
  maxTicketsPerOrder: number | null;
  voteListOpen: boolean;
  dressCode: string | null;
  idRequired: boolean | null;
  /** Past-event rating (route 32 `when=past`, § C.6). */
  rating: { average: number; count: number } | null;
};

export type TicketTier = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  regularPriceCents: number | null;
  doorPriceCents: number | null;
  currency: string;
  isFree: boolean;
  benefits: string[];
  seatsMax: number | null;
  seatsAvailable: number | null;
  isOnSale: boolean;
  kind: string | null;
  options: { id: string; label: string; peopleCount: number | null; priceCents: number | null }[];
  allowsGroupBooking: boolean;
  maxPerOrder: number | null;
};

export type OpeningHours = { day: number; opens: string; closes: string };

export type VenueCard = {
  id: string;
  slug: string | null;
  name: string;
  venueType: string | null;
  description: string;
  addressLine1: string | null;
  area: string | null;
  city: string | null;
  postalCode: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
  coverImageUrl: string | null;
  logoUrl: string | null;
  priceLevel: number | null;
  phone: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  amenities: string[];
  openingHours: OpeningHours[];
  openingHoursNote: string | null;
  openNow: boolean | null;
  closesAt: string | null;
  nextOpensAt: string | null;
  rating: { average: number; count: number } | null;
  followerCount: number | null;
  eventsThisWeek: number | null;
  eventsThisMonth: number | null;
  hasEventNow: boolean;
  partyTypes: string[];
  musicStyles: string[];
  organizerId: string | null;
  nextEvent: { id: string; slug: string | null; title: string; startsAt: string | null } | null;
  minAge: number | null;
  idRequired: boolean | null;
  dressCode: string | null;
  nearestTransit: string | null;
  distanceKm: number | null;
};

export type RankedVenue = { rank: number; venue: VenueCard };

export type Organizer = {
  id: string;
  slug: string | null;
  name: string;
  tagline: string | null;
  about: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  establishedYear: number | null;
  isVerified: boolean;
  city: string | null;
  specialties: string[];
  avgRating: number | null;
  reviewCount: number | null;
  eventCount: number | null;
  followerCount: number | null;
  refundPolicy: string | null;
  cancellationPolicy: string | null;
  partnerType: string | null;
  primaryVenue: { id: string; slug: string | null; name: string } | null;
};

export type Review = {
  id: string;
  rating: number;
  comment: string;
  createdAt: string | null;
  authorName: string;
  adminReply: string | null;
  eventTitle: string | null;
};

export type ReviewPage = {
  average: number | null;
  count: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  items: Review[];
  hasMore: boolean;
};

export type VoteTrack = { id: string; title: string; artistName: string; voteCount: number; artworkUrl: string | null };
export type VoteList = { title: string | null; open: boolean; items: VoteTrack[] };

export type MediaItem = { id: string; url: string; thumbnailUrl: string | null; mediaType: "image" | "video"; caption: string | null };

export type PlayedVenue = { id: string | null; slug: string | null; name: string; area: string | null; city: string | null; registered: boolean };

export type Tag = { id: string; slug: string; label: string; type: string };
export type City = { city: string; eventCount: number | null; venueCount: number | null };
