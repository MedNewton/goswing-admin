/**
 * View-model types consumed by UI components.
 *
 * These are intentionally separate from database row types
 * (see database.ts). Domain mappers convert DB rows -> view models.
 */

// Re-export database types for convenience
export type {
  Database,
  Row,
  Insert,
  Update,
  TableName,
  EventPolicy,
  OrganizerPolicy,
} from "./database";

import type { EventPolicy } from "./database";

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export interface Event {
  id: string;
  title: string;
  description?: string;
  image: string;
  date: string;             // formatted start date
  startsAt?: string;        // ISO (optional until pages wired)
  endsAt?: string;          // ISO
  location: string;         // venue name + city
  venue?: string;
  capacity?: number;
  attendeeCount: number;
  reservationCount?: number;
  status: "published" | "draft" | "completed" | "cancelled" | "live";
  category?: string;
  ticketsSold?: number;
  revenue?: number;         // formatted / display value
  currency?: string;
  minPrice?: string;        // formatted
  isFree?: boolean;
  organizerId?: string;
  organizerName?: string;
  tags?: string[];
  partyTypes?: string[];
  musicStyles?: string[];
  extraServices?: string[];
  // New fields
  songSuggestionsCount?: number;
  checkedInCount?: number;
  reviewScore?: number | null;
  waitlistEnabled?: boolean;
  approvalMode?: string;
  sharingEnabled?: boolean;
  policies?: EventPolicy[];
}

// ---------------------------------------------------------------------------
// Venues
// ---------------------------------------------------------------------------
export interface Venue {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  region: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
  venueType: string | null;
  timezone: string | null;
  createdAt: string;
  postalCode: string | null;
  capacity: number | null;
  organizerId: string | null;
  description: string | null;
  freeAccess: boolean;
  freeForLadies: boolean;
  coverImageUrl: string | null;
}

// ---------------------------------------------------------------------------
// Attendees
// ---------------------------------------------------------------------------
export interface Attendee {
  id: string;
  name: string;
  email: string;
  eventId: string;
  eventName: string;
  checkedIn: boolean;
  checkInTime?: string;
  ticketType?: string;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------
export interface Order {
  id: string;
  eventId: string;
  eventName: string;
  customerName: string;
  customerEmail?: string;
  offerType: string;        // ticket type name snapshot
  amount: number;           // total in cents
  amountFormatted?: string; // e.g. "$45.00"
  currency?: string;
  status: "confirmed" | "pending" | "cancelled" | "draft" | "expired" | "refunded" | "checkedIn";
  date: string;             // formatted ordered_at
  orderedAt?: string;       // ISO
  itemCount?: number;
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------
export interface Review {
  id: string;
  eventId?: string;
  eventName?: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  date: string;
  helpful: number;
  adminLiked: boolean;
  adminReply?: string;
  adminReplyAt?: string;
}

// ---------------------------------------------------------------------------
// Songs / Music
// ---------------------------------------------------------------------------
export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  deezerLink?: string;
  likes: number;
  plays?: number;
  genre?: string;
  eventId?: string;
  eventName?: string;
  /** How many users suggested this track (Phase 4 EXT route 108). */
  suggestionCount?: number;
  createdAt?: string;
}

export interface Playlist {
  id: string;
  name: string;
  songCount: number;
  eventName?: string;
  color: string;
}

// ---------------------------------------------------------------------------
// Marketing (static / non-MVP)
// ---------------------------------------------------------------------------
export interface Campaign {
  id: string;
  name: string;
  type: "email" | "social" | "paid";
  status: "active" | "paused" | "completed";
  reach: number;
  clicks: number;
  conversions: number;
}

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------
export interface Transaction {
  id: string;
  eventId: string;
  eventName: string;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  grossFormatted: string;
  feeFormatted: string;
  netFormatted: string;
  currency: string;
  date: string;
  orderedAt?: string;       // ISO timestamp for precise date operations
  status: "completed" | "pending" | "failed";
  provider: string;
}

// ---------------------------------------------------------------------------
// Dashboard stats
// ---------------------------------------------------------------------------
export interface Stats {
  totalEvents: number;
  totalAttendees: number;
  totalTickets: number;
  avgRating: number;
  pageViews?: number;
  formBookings?: number;
  conversionRate?: number;
  totalRevenue?: number;
  totalRevenueFormatted?: string;
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------
export interface GalleryItem {
  id: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption?: string;
  sortOrder: number;
}

// ---------------------------------------------------------------------------
// Venue Reviews
// ---------------------------------------------------------------------------
export interface VenueReview {
  id: string;
  venueId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  date: string;
  adminLiked: boolean;
  adminReply?: string;
  adminReplyAt?: string;
}

// ---------------------------------------------------------------------------
// Payouts
// ---------------------------------------------------------------------------
export interface Payout {
  id: string;
  organizerId: string;
  amountCents: number;
  amountFormatted: string;
  currency: string;
  status: "pending" | "processing" | "completed" | "failed";
  scheduledAt?: string;
  completedAt?: string;
  provider: string;
  periodStart?: string;
  periodEnd?: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Organizer Payment Methods
// ---------------------------------------------------------------------------
export interface OrganizerPaymentMethod {
  id: string;
  organizerId: string;
  methodType: "payment" | "withdrawal";
  provider: string;
  providerAccountId?: string;
  label?: string;
  isDefault: boolean;
  details: Record<string, unknown>;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Organizer Members / Roles
// ---------------------------------------------------------------------------
export type { OrganizerRole } from "./database";

// ---------------------------------------------------------------------------
// Event Overview (analytics)
// ---------------------------------------------------------------------------
export interface TicketSalesBreakdown {
  ticketTypeName: string;
  ticketsSold: number;
  revenue: number;       // cents
  revenueFormatted: string;
}

export interface EventOverview {
  eventId: string;
  reservationsCount: number;
  songSuggestionsCount: number;
  checkedInCount: number;
  reviewScore: number | null;
  reviewCount: number;
  totalTicketsSold: number;
  totalRevenue: number;   // cents
  totalRevenueFormatted: string;
  ticketSalesBreakdown: TicketSalesBreakdown[];
  conversionRate: number | null;  // percentage
  cancellationRate: number | null; // percentage
}

// ---------------------------------------------------------------------------
// Phase 4 — artists, line-up, music settings, vote lists, venue code, door
// ---------------------------------------------------------------------------
export type ArtistKind = "dj" | "band" | "live_act" | "singer" | "other";

export interface ArtistLinks {
  spotifyUrl: string | null;
  appleMusicUrl: string | null;
  soundcloudUrl: string | null;
  youtubeUrl: string | null;
  instagramHandle: string | null;
  websiteUrl: string | null;
}

export interface Artist {
  id: string;
  slug: string | null;
  name: string;
  kind: ArtistKind;
  avatarUrl: string | null;
  genres: string[];
  city: string | null;
  followerCount: number;
  isVerified: boolean;
  createdByOrganizerId: string | null;
  /** True when the artist claimed the profile (then organizers cannot edit it). */
  isClaimed: boolean;
  links: ArtistLinks | null;
  spotifyArtistId: string | null;
}

export interface LineupEntry {
  artist: Artist;
  role: string | null;
  setStartsAt: string | null;
  setEndsAt: string | null;
  isHeadliner: boolean;
  sortOrder: number;
}

export type MusicMode = "both" | "suggest" | "vote" | "none";

export interface MusicSettings {
  musicMode: MusicMode;
  suggestionsCloseAt: string | null;
  suggestionsPerUser: number;
  votingRequiresTicket: boolean;
}

export type VoteListStatus = "draft" | "open" | "closed";

export interface VoteListTrack {
  trackId: string;
  title: string;
  artistName: string;
  artworkUrl: string | null;
  voteCount: number;
  fromSuggestionId: string | null;
  /** Phase 5 (EXT 176 / route 342): when the DJ played it. `undefined` = the server did not send the field. */
  playedAt?: string | null;
}

export interface VoteList {
  id: string;
  title: string;
  status: VoteListStatus;
  opensAt: string | null;
  closesAt: string | null;
  votesPerUser: number;
  tracks: VoteListTrack[];
}

export interface VenueCode {
  venueCode: string;
  rotatesAt: string | null;
}

export type DoorPaymentStatus = "paid" | "unpaid" | "free" | "refunded" | "unknown";

export interface DoorTicket {
  id: string | null;
  ticketCode: string | null;
  ticketTypeName: string | null;
  holderName: string | null;
  paymentStatus: DoorPaymentStatus;
  chargedPriceCents: number | null;
  currency: string | null;
  checkedInAt: string | null;
}

export interface DoorReservation {
  id: string | null;
  bookingRef: string | null;
  ticketsTotal: number | null;
  ticketsCheckedIn: number | null;
}

export interface CheckinOutcome {
  result: "checked_in" | "payment_due";
  ticket: DoorTicket;
  reservation: DoorReservation | null;
  checkinId: string | null;
}

export interface Guest {
  ticketId: string | null;
  ticketCode: string | null;
  holderName: string | null;
  ticketTypeName: string | null;
  paymentStatus: DoorPaymentStatus;
  checkedInAt: string | null;
  checkinId: string | null;
  chargedPriceCents: number | null;
  currency: string | null;
  bookingRef: string | null;
}

/** Minimal event info used by the per-event screens (line-up, music, door). */
export interface EventHeader {
  id: string;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  venueName: string | null;
  currency: string | null;
}
