export type RequestStatus = "pending" | "approved" | "declined" | "withdrawn" | "expired";

export type HostingRequest = {
  id: string;
  status: RequestStatus;
  event: { id: string; title: string; status: string | null } | null;
  startsAt: string | null;
  endsAt: string | null;
  expectedGuests: number | null;
  message: string | null;
  venue: { id: string | null; name: string; logoUrl: string | null; city: string | null; area: string | null };
  createdAt: string | null;
  answeredAt: string | null;
  declineReason: string | null;
};

export type PartnerVenue = {
  venue: { id: string; name: string; slug: string | null; venueType: string | null; area: string | null; city: string | null; capacity: number | null; coverImageUrl: string | null };
  eventsCount: number;
  guestsCount: number;
  nextEventAt: string | null;
  hasPendingRequest: boolean;
};

export type PartnerVenuesData = {
  kpis: { partnerVenues: number; pending: number; eventsAtPartners: number; approvalRate: number | null };
  items: PartnerVenue[];
};

export type PlaceUsed = { name: string; address: string | null; city: string | null; area: string | null; eventsCount: number; lastUsedAt: string | null };

/** An event of this organizer that a request can be about. */
export type RequestableEvent = { id: string; title: string; startsAt: string; endsAt: string | null; status: string };
