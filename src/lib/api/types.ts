/**
 * Raw response shapes of the Gooswing REST API Phase 3 routes (60–127).
 * Contract: rest-api-phase-3-admin-routes.md + gooswing-staging.postman_collection3.json.
 * All keys camelCase; timestamps ISO-8601 UTC; money in integer cents.
 */

export type AdminRole = "admin" | "dj" | "entrance_manager" | "finance_manager";

// ── Session / profile / onboarding (60–65) ─────────────────────────────────

export type ApiAdminContext = Readonly<{
  userId: string;
  role: AdminRole;
  needsOnboarding: boolean;
  organizer: Readonly<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  }> | null;
}>;

export type ApiProvisionResult = Readonly<{ needsOnboarding: boolean }>;

export type ApiAdminProfile = Readonly<{
  userId: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  occupation: string | null;
}>;

export type ApiCustomPolicy = Readonly<{ title: string; description: string }>;

export type ApiOnboardingData = Readonly<{
  personal: Readonly<{
    displayName: string | null;
    phone: string | null;
    avatarUrl: string | null;
  }>;
  organizer: Readonly<{
    id: string;
    name: string;
    tagline: string | null;
    about: string | null;
    city: string | null;
    countryCode: string | null;
    email: string | null;
    phone: string | null;
    websiteUrl: string | null;
    instagramHandle: string | null;
    facebookHandle: string | null;
    tiktokHandle: string | null;
    logoUrl: string | null;
    coverImageUrl: string | null;
    customPolicies: ApiCustomPolicy[];
  }> | null;
  venue: Readonly<{
    id: string;
    name: string;
    venueType: string | null;
    description: string | null;
    freeAccess: boolean;
    freeForLadies: boolean;
    addressLine1: string | null;
    city: string | null;
    region: string | null;
    countryCode: string | null;
    postalCode: string | null;
    capacity: number | null;
    lat: number | null;
    lng: number | null;
  }> | null;
}>;

export type ApiOnboardingResult = Readonly<{
  organizerId: string;
  venueId: string;
}>;

// ── Organizer & assets (66–72) ─────────────────────────────────────────────

export type ApiAdminOrganizer = Readonly<{
  id: string;
  name: string;
  tagline: string | null;
  about: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  city: string | null;
  countryCode: string | null;
  email: string | null;
  phone: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  facebookHandle: string | null;
  tiktokHandle: string | null;
  snapchatHandle: string | null;
  youtubeHandle: string | null;
  twitterHandle: string | null;
  pinterestHandle: string | null;
  googleBusinessUrl: string | null;
  cancellationPolicy: string | null;
  refundPolicy: string | null;
  customPolicies: ApiCustomPolicy[];
  specialties: string[] | null;
  establishedYear: number | null;
  isVerified: boolean | null;
  createdAt: string;
}>;

export type ApiGalleryItem = Readonly<{
  id: string;
  url: string;
  mediaType: "image" | "video";
  caption: string | null;
  sortOrder: number;
}>;

export type ApiTag = Readonly<{
  id: string;
  label: string;
  slug: string;
  type: string;
}>;

// ── Events (75–80) ─────────────────────────────────────────────────────────

export type ApiAdminEvent = Readonly<{
  id: string;
  title: string;
  description: string | null;
  heroImageUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  status: string;
  venueId: string | null;
  venueName: string | null;
  venueCity: string | null;
  organizerId: string;
  organizerName: string | null;
  currency: string;
  minPriceCents: number;
  isFree: boolean;
  attendeeCount: number;
  waitlistEnabled: boolean;
  approvalMode: string;
  sharingEnabled: boolean;
  policies: ApiCustomPolicy[];
  tags: string[];
  partyTypes: string[];
  musicStyles: string[];
  extraServices: string[];
  reservationCount: number;
  songSuggestionsCount: number;
  checkedInCount: number;
  reviewScore: number | null;
}>;

export type ApiAdminEventDetailEvent = ApiAdminEvent &
  Readonly<{ externalId: string | null; createdAt: string }>;

export type ApiAdminTicketType = Readonly<{
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  capacity: number | null;
  benefits: string[];
  salesStartAt: string | null;
  salesEndAt: string | null;
  isFree: boolean;
  freeForLadies: boolean;
}>;

export type ApiAdminEventVenue = Readonly<{
  id: string;
  name: string;
  city: string | null;
  addressLine1: string | null;
  region: string | null;
  countryCode: string | null;
  timezone: string | null;
  venueType: string | null;
  lat: number | null;
  lng: number | null;
  capacity: number | null;
}>;

export type ApiAdminEventOrganizer = Readonly<{
  id: string;
  name: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  tagline: string | null;
  about: string | null;
  establishedYear: number | null;
  isVerified: boolean | null;
  city: string | null;
  countryCode: string | null;
  phone: string | null;
  email: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  facebookHandle: string | null;
  specialties: string[] | null;
  cancellationPolicy: string | null;
  refundPolicy: string | null;
}>;

export type ApiAdminEventDetail = Readonly<{
  event: ApiAdminEventDetailEvent;
  tagIds: string[];
  ticketTypes: ApiAdminTicketType[];
  gallery: ApiGalleryItem[];
  venue: ApiAdminEventVenue | null;
  organizer: ApiAdminEventOrganizer | null;
}>;

export type ApiEventOverview = Readonly<{
  eventId: string;
  reservationsCount: number;
  songSuggestionsCount: number;
  checkedInCount: number;
  reviewScore: number | null;
  reviewCount: number;
  totalTicketsSold: number;
  totalRevenueCents: number;
  currency: string;
  cancellationRate: number | null;
  ticketSalesBreakdown: ReadonlyArray<
    Readonly<{
      ticketTypeName: string;
      ticketsSold: number;
      revenueCents: number;
    }>
  >;
}>;

export type ApiTicketTierInput = Readonly<{
  id?: string;
  name: string;
  priceCents: number;
  currency?: string;
  description?: string | null;
  capacity?: number | null;
  isFree?: boolean;
  freeForLadies?: boolean;
}>;

export type ApiGalleryItemInput = Readonly<{
  url: string;
  mediaType?: "image" | "video";
  caption?: string | null;
}>;

export type ApiCreateEventInput = Readonly<{
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt?: string | null;
  venueId?: string | null;
  heroImageUrl?: string | null;
  publish?: boolean;
  currency?: string;
  approvalMode?: "auto" | "manual";
  sharingEnabled?: boolean;
  policies?: ApiCustomPolicy[];
  ticketTiers?: ApiTicketTierInput[];
  tagIds?: string[];
  galleryItems?: ApiGalleryItemInput[];
  /** Phase 4 § L.1. */
  musicSettings?: ApiMusicSettings;
  /** Phase 4 § L.1 (create only here; edits go through route 175). */
  lineup?: ApiLineupInputItem[];
}>;

// ── Venues (81–89) ─────────────────────────────────────────────────────────

export type ApiAdminVenue = Readonly<{
  id: string;
  name: string;
  addressLine1: string | null;
  city: string | null;
  region: string | null;
  countryCode: string | null;
  postalCode: string | null;
  lat: number | null;
  lng: number | null;
  venueType: string | null;
  timezone: string | null;
  capacity: number | null;
  organizerId: string | null;
  description: string | null;
  freeAccess: boolean;
  freeForLadies: boolean;
  coverImageUrl: string | null;
  createdAt: string;
}>;

export type ApiVenueSelectItem = Readonly<{
  id: string;
  name: string;
  city: string | null;
}>;

export type ApiVenueStats = Readonly<{
  eventCount: number;
  totalAttendees: number;
  reviewScore: number | null;
  reviewCount: number;
  followerCount: number;
}>;

export type ApiVenueEventItem = Readonly<{
  id: string;
  title: string;
  heroImageUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  status: string;
  attendeeCount: number;
  minPriceCents: number;
  isFree: boolean;
  currency: string;
}>;

export type ApiVenueEvents = Readonly<{
  live: ApiVenueEventItem[];
  upcoming: ApiVenueEventItem[];
  past: ApiVenueEventItem[];
  all: ApiVenueEventItem[];
}>;

export type ApiSimilarVenue = Readonly<{
  id: string;
  name: string;
  city: string | null;
  venueType: string | null;
  capacity: number | null;
}>;

export type ApiReviewStats = Readonly<{
  count: number;
  average: number;
  distribution: Readonly<Record<"1" | "2" | "3" | "4" | "5", number>>;
}>;

export type ApiVenueReview = Readonly<{
  id: string;
  venueId: string;
  userName: string;
  userAvatarUrl: string | null;
  rating: number;
  comment: string;
  createdAt: string;
  adminLiked: boolean;
  adminReply: string | null;
  adminReplyAt: string | null;
}>;

// ── Orders & attendees (90–94) ─────────────────────────────────────────────

export type ApiOrderBilling = Readonly<{
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}>;

export type ApiOrderListItem = Readonly<{
  id: string;
  eventId: string;
  eventTitle: string;
  status: string;
  billing: ApiOrderBilling;
  totalAmountCents: number;
  currency: string;
  orderedAt: string;
  items: ReadonlyArray<
    Readonly<{
      ticketTypeName: string;
      quantity: number;
      unitPriceCents: number;
      lineTotalCents: number;
    }>
  >;
}>;

export type ApiOrderDetail = Readonly<{
  id: string;
  eventId: string;
  eventTitle: string;
  status: string;
  currency: string;
  subtotalCents: number;
  serviceFeeCents: number;
  taxCents: number;
  totalAmountCents: number;
  orderedAt: string;
  updatedAt: string | null;
  billing: ApiOrderBilling;
  items: ReadonlyArray<
    Readonly<{
      id: string;
      ticketTypeName: string;
      quantity: number;
      unitPriceCents: number;
      currency: string;
      lineTotalCents: number;
      benefits: string[];
    }>
  >;
}>;

export type ApiAttendee = Readonly<{
  reservationId: string;
  name: string | null;
  email: string | null;
  eventId: string;
  eventTitle: string;
  checkedInAt: string | null;
  ticketSummary: string | null;
}>;

export type ApiCheckinSummaryItem = Readonly<{
  eventId: string;
  eventTitle: string;
  totalReservations: number;
  checkedIn: number;
  cancelled: number;
}>;

// ── Finance (95–101) ───────────────────────────────────────────────────────

export type ApiTransaction = Readonly<{
  id: string;
  eventId: string;
  eventTitle: string;
  grossCents: number;
  platformFeeCents: number;
  netCents: number;
  currency: string;
  status: "completed" | "pending" | "failed";
  provider: string;
  orderedAt: string;
}>;

export type ApiTransactionStats = Readonly<{
  transactionCount: number;
  totalGrossCents: number;
  totalFeesCents: number;
  totalNetCents: number;
  currency: string;
}>;

export type ApiTransactionsResponse = Readonly<{
  items: ApiTransaction[];
  stats: ApiTransactionStats;
}>;

export type ApiPayout = Readonly<{
  id: string;
  organizerId: string;
  amountCents: number;
  currency: string;
  status: "pending" | "processing" | "completed" | "failed";
  provider: string;
  scheduledAt: string | null;
  completedAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  createdAt: string;
}>;

export type ApiFinancePaymentMethod = Readonly<{
  id: string;
  organizerId: string;
  methodType: "payment" | "withdrawal";
  provider: string;
  providerAccountId: string | null;
  label: string | null;
  isDefault: boolean;
  details: Record<string, unknown>;
  createdAt: string;
}>;

// ── Review moderation (102–107) ────────────────────────────────────────────

export type ApiAdminReview = Readonly<{
  id: string;
  eventId: string;
  eventTitle: string;
  userName: string;
  userAvatarUrl: string | null;
  rating: number;
  comment: string;
  createdAt: string;
  adminLiked: boolean;
  adminReply: string | null;
  adminReplyAt: string | null;
}>;

export type ApiLikeToggleResult = Readonly<{ id: string; adminLiked: boolean }>;

export type ApiReplyResult = Readonly<{
  id: string;
  adminReply: string | null;
  adminReplyAt: string | null;
}>;

// ── Music (108) ────────────────────────────────────────────────────────────

export type ApiSongSuggestion = Readonly<{
  id: string;
  eventId: string;
  eventTitle: string;
  trackTitle: string;
  artistName: string;
  albumTitle: string | null;
  artworkUrl: string | null;
  deezerLink: string | null;
  createdAt: string;
  /** Phase 4 § L.7: how many users suggested this track (EXT route 108). */
  suggestionCount?: number | null;
  /** Present on the Phase 2 suggestion shape; read when the admin route has it. */
  deezerTrackId?: string | null;
}>;

// ── Team (109–113) ─────────────────────────────────────────────────────────

export type ApiTeamMember = Readonly<{
  memberId: string;
  userId: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  role: AdminRole;
  joinedAt: string;
}>;

export type ApiUserMatch = Readonly<{
  userId: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
}>;

// ── Dashboard overview (114) ───────────────────────────────────────────────

export type ApiOverview = Readonly<{
  stats: Readonly<{
    totalEvents: number;
    totalAttendees: number;
    totalTickets: number;
    avgRating: number;
    totalRevenueCents: number;
    currency: string;
  }>;
  recentEvents: ApiAdminEvent[];
}>;

// ── Uploads (115) ──────────────────────────────────────────────────────────

export type ApiUploadKind = "eventHero" | "eventGallery" | "organizerImage";

export type ApiUploadResult = Readonly<{
  url: string;
  mediaType: "image" | "video";
}>;

// ── Public discover (116–127) ──────────────────────────────────────────────

export type ApiPublicEventCard = Readonly<{
  id: string;
  title: string;
  description: string | null;
  heroImageUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  venueName: string | null;
  venueCity: string | null;
  organizerName: string | null;
  currency: string;
  minPriceCents: number;
  isFree: boolean;
  attendeeCount: number;
  tags: string[];
  partyTypes: string[];
  musicStyles: string[];
  extraServices: string[];
}>;

export type ApiPublicTicketType = Readonly<{
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  capacity: number | null;
}>;

export type ApiPublicOrganizer = Readonly<{
  id: string;
  name: string;
  logoUrl: string | null;
  tagline: string | null;
  about: string | null;
  coverImageUrl: string | null;
  city: string | null;
  countryCode: string | null;
  phone: string | null;
  email: string | null;
  websiteUrl: string | null;
  instagramHandle: string | null;
  facebookHandle: string | null;
  tiktokHandle?: string | null;
  snapchatHandle?: string | null;
  specialties: string[] | null;
}>;

export type ApiPublicVenue = Readonly<{
  id: string;
  name: string;
  addressLine1: string | null;
  city: string | null;
  region: string | null;
  countryCode: string | null;
  postalCode: string | null;
  lat: number | null;
  lng: number | null;
  venueType: string | null;
  timezone: string | null;
  capacity: number | null;
  organizerId: string | null;
  description: string | null;
  freeAccess: boolean;
  freeForLadies: boolean;
  coverImageUrl: string | null;
}>;

export type ApiPublicEventDetail = Readonly<{
  event: ApiPublicEventCard;
  ticketTypes: ApiPublicTicketType[];
  organizer: ApiPublicOrganizer | null;
  venue: Readonly<{
    id: string;
    name: string;
    city: string | null;
    addressLine1: string | null;
    region: string | null;
    countryCode: string | null;
    timezone: string | null;
    venueType: string | null;
    lat: number | null;
    lng: number | null;
  }> | null;
}>;

export type ApiPublicVenueDetail = Readonly<{
  venue: ApiPublicVenue;
  organizer: ApiPublicOrganizer | null;
}>;

export type ApiCityInfo = Readonly<{
  city: string;
  eventCount: number;
  venueCount: number;
}>;

/** Generic `{ items: [...] }` envelope used by every Phase 3 list route. */
export type ApiItems<T> = Readonly<{ items: T[] }>;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 4 admin routes (172–185) — 2026-11-27-rest-api-phase-4-redesign-routes.md
// § F, § J.1, § L.1, § L.4–L.9. Optional fields are typed loosely on purpose:
// the routes are new, so mappers (src/lib/mappers/*) treat everything as
// possibly null or missing.
// ═══════════════════════════════════════════════════════════════════════════

/** Cursor list envelope (Phase 4 § A.4). */
export type ApiCursorPage<T> = Readonly<{
  items: T[];
  nextCursor?: string | null;
  hasMore?: boolean;
}>;

// ── Artists (§ F.1, routes 172–174) ────────────────────────────────────────

export type ApiArtistKind = "dj" | "band" | "live_act" | "singer" | "other";

export type ApiArtistLinks = Readonly<{
  spotifyUrl?: string | null;
  appleMusicUrl?: string | null;
  soundcloudUrl?: string | null;
  youtubeUrl?: string | null;
  instagramHandle?: string | null;
  websiteUrl?: string | null;
}>;

/** `ArtistCard` (§ F.1) plus the admin-only fields of route 172. */
export type ApiAdminArtist = Readonly<{
  id: string;
  slug?: string | null;
  name?: string | null;
  kind?: string | null;
  avatarUrl?: string | null;
  genres?: string[] | null;
  city?: string | null;
  followerCount?: number | null;
  isVerified?: boolean | null;
  createdByOrganizerId?: string | null;
  /** Not in the spec yet (§ N.3); read when present. */
  isClaimed?: boolean | null;
  claimedByUserId?: string | null;
  links?: ApiArtistLinks | null;
  spotifyArtistId?: string | null;
}>;

/** Body of route 173 (create) and 174 (partial update). `genres` are tag ids. */
export type ApiArtistInput = Readonly<{
  name?: string;
  kind?: ApiArtistKind;
  genres?: string[];
  city?: string | null;
  avatarUrl?: string | null;
  links?: ApiArtistLinks;
  spotifyArtistId?: string | null;
}>;

/** Route 173 response (201 created / 200 existing). */
export type ApiArtistUpsertResult = Readonly<{
  artistId: string;
  created?: boolean;
}>;

// ── Line-up (§ F.5, § L.1, route 175) ──────────────────────────────────────

export type ApiLineupItem = Readonly<{
  artist?: ApiAdminArtist | null;
  role?: string | null;
  setStartsAt?: string | null;
  setEndsAt?: string | null;
  isHeadliner?: boolean | null;
  sortOrder?: number | null;
}>;

export type ApiLineupResponse = Readonly<{ items?: ApiLineupItem[] | null }>;

export type ApiLineupInputItem = Readonly<{
  artistId: string;
  role: string | null;
  setStartsAt: string | null;
  setEndsAt: string | null;
  isHeadliner: boolean;
}>;

// ── Music settings (§ J.1 / § L.1) ─────────────────────────────────────────

export type ApiMusicMode = "both" | "suggest" | "vote" | "none";

export type ApiMusicSettings = Readonly<{
  musicMode: ApiMusicMode;
  suggestionsCloseAt: string | null;
  suggestionsPerUser: number;
  votingRequiresTicket: boolean;
}>;

/** Route 160 — GET /v1/events/:id/music (fallback read of music settings). */
export type ApiEventMusicState = Readonly<{
  musicMode?: string | null;
  suggestions?: Readonly<{
    closesAt?: string | null;
    perUserLimit?: number | null;
  }> | null;
}>;

// ── Vote lists (§ L.7, routes 176–179) ─────────────────────────────────────

export type ApiVoteListStatus = "draft" | "open" | "closed";

export type ApiVoteListTrack = Readonly<{
  trackId?: string | null;
  title?: string | null;
  artistName?: string | null;
  artworkUrl?: string | null;
  voteCount?: number | null;
  fromSuggestionId?: string | null;
  /** Phase 5 (EXT route 176, route 342). */
  playedAt?: string | null;
}>;

export type ApiVoteList = Readonly<{
  voteListId?: string | null;
  /** Accepted as an alias in case the server uses `id`. */
  id?: string | null;
  title?: string | null;
  status?: string | null;
  opensAt?: string | null;
  closesAt?: string | null;
  votesPerUser?: number | null;
  items?: ApiVoteListTrack[] | null;
}>;

/** Deezer track payload (Phase 2 § O.1 + Phase 4 § J.3). */
export type ApiDeezerTrackInput = Readonly<{
  deezerTrackId: string;
  trackTitle: string;
  artistName: string;
  deezerArtistId: string | null;
  deezerAlbumId: string | null;
  albumTitle: string | null;
  artworkUrl: string | null;
  deezerLink: string | null;
  previewUrl: string | null;
  durationSec: number | null;
}>;

export type ApiVoteListCreateInput = Readonly<{
  title: string;
  votesPerUser: number;
  trackIds?: string[];
  fromSuggestionIds?: string[];
  tracks?: ApiDeezerTrackInput[];
  opensAt?: string | null;
  closesAt?: string | null;
}>;

// ── Venue code (§ L.8, routes 180–181) ─────────────────────────────────────

export type ApiVenueCode = Readonly<{
  venueCode?: string | null;
  rotatesAt?: string | null;
}>;

// ── Door check-in (§ L.9, routes 182–185) ──────────────────────────────────

export type ApiDoorTicket = Readonly<{
  id?: string | null;
  ticketCode?: string | null;
  ticketTypeName?: string | null;
  holderName?: string | null;
  paymentStatus?: string | null;
  chargedPriceCents?: number | null;
  currency?: string | null;
  checkedInAt?: string | null;
  paidVia?: string | null;
}>;

export type ApiDoorReservation = Readonly<{
  id?: string | null;
  bookingRef?: string | null;
  ticketsTotal?: number | null;
  ticketsCheckedIn?: number | null;
}>;

/** Route 182 response (and, possibly, route 184's). */
export type ApiCheckinResponse = Readonly<{
  result?: string | null;
  ticket?: ApiDoorTicket | null;
  reservation?: ApiDoorReservation | null;
  checkinId?: string | null;
}>;

export type ApiCollectPaymentInput = Readonly<{
  method: "cash" | "card_terminal";
  amountCents: number;
  checkInAfterPayment: boolean;
}>;

/** Route 185 item. */
export type ApiGuest = Readonly<{
  ticketId?: string | null;
  id?: string | null;
  ticketCode?: string | null;
  holderName?: string | null;
  ticketTypeName?: string | null;
  paymentStatus?: string | null;
  checkedInAt?: string | null;
  checkinId?: string | null;
  chargedPriceCents?: number | null;
  currency?: string | null;
  reservationId?: string | null;
  bookingRef?: string | null;
}>;
