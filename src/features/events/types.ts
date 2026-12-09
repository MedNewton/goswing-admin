/**
 * Event shapes used by the workspace screens. Route 75/76/77 answers are read
 * leniently: Phase 5 fields (§ G.2–G.6) are optional, so the screens work on
 * today's server and pick up the new fields as they ship.
 */

export type DisplayStatus =
  | "draft"
  | "scheduled"
  | "on_sale"
  | "live"
  | "ended"
  | "cancelled"
  | "pending_venue"
  | "venue_to_choose"
  | "paused"
  | "sold_out"
  | "not_on_sale";

export type EventStatus = "draft" | "scheduled" | "published" | "live" | "completed" | "cancelled";

export type VenueApproval = "not_needed" | "pending" | "approved" | "declined" | "withdrawn" | "expired";

export type RepeatFreq = "weekly" | "biweekly" | "monthly";

export type EventVenueRef = {
  id: string | null;
  name: string;
  city: string | null;
  registered: boolean;
  googlePlaceId: string | null;
};

export type EventListItem = {
  id: string;
  title: string;
  heroImageUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  status: EventStatus;
  displayStatus: DisplayStatus;
  publishAt: string | null;
  updatedAt: string | null;
  /** null when the server does not report it yet (route 268 not live). */
  salesPaused: boolean | null;
  ticketsSold: number | null;
  capacity: number | null;
  reservationCount: number;
  songSuggestionsCount: number;
  checkedInCount: number;
  reviewScore: number | null;
  revenueCents: number | null;
  currency: string;
  venue: EventVenueRef | null;
  venueApprovalStatus: VenueApproval;
  isGuestEvent: boolean;
  canEdit: boolean;
  organizerName: string | null;
  series: { freq: RepeatFreq; seriesId: string | null; nextOccurrenceStartsAt: string | null } | null;
  slug: string | null;
  artistNames: string[];
};

export type TierKind = "guest" | "timed" | "ga" | "drink" | "table" | "early" | "waves" | "day" | "multi" | "vippass" | "custom";

export type PriceOption = { mode: "fixed" | "pct"; value: number };

export type Tier = {
  id: string;
  kind: TierKind;
  name: string;
  description: string | null;
  priceCents: number;
  doorPriceCents: number | null;
  salePriceCents: number | null;
  currency: string;
  capacity: number | null;
  soldCount: number | null;
  isFree: boolean;
  freeForLadies: boolean;
  benefits: string[];
  salesStartAt: string | null;
  salesEndAt: string | null;
  salesEndAfterQty: number | null;
  opensNextOnEnd: boolean;
  validUntil: string | null;
  drinks: { type: "glass" | "bucket" | "bottle"; count: number | null; kinds: string[]; description: string | null } | null;
  admitsCount: number;
  qrMode: "group" | "per_guest";
  waves: { id: string | null; name: string; priceCents: number; capacity: number; soldCount: number; status: "sold_out" | "on_sale" | "upcoming" | null }[];
  validDays: string[];
  zones: string[];
  studentPrice: PriceOption | null;
  fastTrack: boolean;
  groupPack: (PriceOption & { size: number }) | null;
  duo: PriceOption | null;
  revenueCents: number | null;
  isOnSale: boolean | null;
  /** Read-only: same value on matching tiers of every date of a series (§ G.16). */
  seriesTierKey: string | null;
};

export type StaffEntry = { memberId: string; displayName: string; avatarUrl: string | null; role: "entry" | "music" };

export type MusicSettingsFull = {
  musicMode: "none" | "suggest" | "vote" | "both";
  suggestionsCloseAt: string | null;
  suggestionsPerUser: number;
  votingRequiresTicket: boolean;
  votingOpens: "live" | "at_time" | "on_publish";
  votingOpensAt: string | null;
  managedBy: "artist" | "team" | "both";
};

export type RefundPolicy = { kind: "goswing_standard" | "none" | "until_48h" | "custom"; details: string | null };

export type EventDetail = EventListItem & {
  description: string | null;
  shortDescription: string | null;
  dressCode: string | null;
  minAge: number | null;
  doorsOpenAt: string | null;
  lastEntryAt: string | null;
  visibility: "public" | "members";
  notifyFollowers: boolean;
  refundPolicy: RefundPolicy | null;
  effectiveRefundPolicy: RefundPolicy | null;
  waitlistEnabled: boolean;
  sharingEnabled: boolean;
  approvalMode: "auto" | "manual";
  payAtVenueEnabled: boolean;
  maxTicketsPerOrder: number | null;
  staff: StaffEntry[] | null;
  doorNotes: string | null;
  musicSettings: MusicSettingsFull | null;
  recurrence: { freq: RepeatFreq; until: string | null; seriesId: string | null; nextOccurrenceStartsAt: string | null } | null;
  eventDays: string[];
  tiers: Tier[];
  tagIds: string[];
  tags: string[];
  policies: { title: string; description: string }[];
  gallery: { url: string; mediaType: "image" | "video" }[];
  hostingRequest: { id: string; status: string; answeredAt: string | null } | null;
  venueDetail: {
    id: string | null;
    name: string;
    city: string | null;
    addressLine1: string | null;
    postalCode: string | null;
    venueType: string | null;
    capacity: number | null;
    lat: number | null;
    lng: number | null;
    registered: boolean;
    googlePlaceId: string | null;
    timezone: string | null;
  } | null;
  organizer: { id: string; name: string; logoUrl: string | null; partnerType: "venue" | "organizer" | null; city: string | null; email: string | null } | null;
  publicUrl: string | null;
  organizerId: string | null;
  hostPartnerType: "venue" | "organizer" | null;
};

export type EventOverview = {
  capacity: number | null;
  ticketsSold: number | null;
  guestList: { sold: number; capacity: number } | null;
  paidTierCount: number | null;
  reservationsCount: number;
  songSuggestionsCount: number;
  votesCount: number | null;
  checkedInCount: number;
  reviewScore: number | null;
  reviewCount: number;
  revenueCents: number | null;
  onlineCents: number | null;
  doorCents: number | null;
  currency: string;
  breakdown: { ticketTypeId: string | null; name: string; ticketsSold: number; capacity: number | null; revenueCents: number | null }[];
};

/** Server action result. `code: "missing"` = the route is not deployed yet. */
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; code: string; message: string; details?: unknown };

/** Route 271 (§ G.16a). */
export type SeriesOccurrence = {
  eventId: string;
  index: number | null;
  startsAt: string;
  status: EventStatus;
  displayStatus: DisplayStatus;
  ticketsSold: number | null;
};

export type EventSeries = {
  seriesId: string;
  freq: RepeatFreq;
  /** `YYYY-MM-DD`, venue local, inclusive. `null` = keeps repeating. */
  until: string | null;
  isStopped: boolean;
  generatedUntil: string | null;
  occurrences: SeriesOccurrence[];
};

/** Routes 272 / 273, per-date results. `kept` = dates left in place because they have bookings. */
export type SeriesResult = {
  updated: string[];
  skipped: { eventId: string; reason: string }[];
  deleted: string[];
  kept: string[];
};
