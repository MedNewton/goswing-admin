// Event lookups shared by the Phase 4 per-event screens (line-up, music &
// voting, door). Those screens are open to the `dj` and `entrance_manager`
// roles, which cannot read the admin event routes (75/76 are admin-only in
// Phase 3 § S), so every lookup falls back to routes those roles can use.

import {
  adminApiCall,
  isApiError,
  isNotFound,
  publicApiCall,
} from "@/lib/api/client";
import type {
  ApiAdminContext,
  ApiAdminEvent,
  ApiAdminEventDetail,
  ApiCheckinSummaryItem,
  ApiItems,
  ApiPublicEventCard,
  ApiPublicEventDetail,
  ApiSongSuggestion,
} from "@/lib/api/types";
import type { EventHeader } from "@/types";

function headerFromAdminEvent(e: ApiAdminEvent): EventHeader {
  return {
    id: e.id,
    title: e.title,
    startsAt: e.startsAt ?? null,
    endsAt: e.endsAt ?? null,
    venueName: e.venueName ?? null,
    currency: e.currency?.trim() || null,
  };
}

function headerFromPublicEvent(e: ApiPublicEventCard): EventHeader {
  return {
    id: e.id,
    title: e.title,
    startsAt: e.startsAt ?? null,
    endsAt: e.endsAt ?? null,
    venueName: e.venueName ?? null,
    currency: e.currency?.trim() || null,
  };
}

export type EventContext = {
  header: EventHeader;
  /** Raw route 76 response, when the caller's role can read it. */
  adminDetail: ApiAdminEventDetail | null;
};

/**
 * Header info for one event: admin detail (route 76) first, then the public
 * event (published events only). Returns null when the event is unknown to
 * both, which the pages turn into a 404.
 */
export async function getEventContext(eventId: string): Promise<EventContext | null> {
  let adminForbidden = false;
  try {
    const detail = await adminApiCall<ApiAdminEventDetail>(`/v1/admin/events/${eventId}`);
    return { header: headerFromAdminEvent(detail.event), adminDetail: detail };
  } catch (error) {
    // 403 (role) or 404 (not this organizer's): try the public view.
    if (!isApiError(error)) throw error;
    adminForbidden = error.status === 403;
  }

  try {
    const detail = await publicApiCall<ApiPublicEventDetail>(`/v1/public/events/${eventId}`);
    return { header: headerFromPublicEvent(detail.event), adminDetail: null };
  } catch (error) {
    if (!isNotFound(error) && !isApiError(error)) throw error;
  }

  // A dj / entrance_manager cannot read route 76, and drafts are not public:
  // still open the screen (its own routes decide), with a generic title.
  if (adminForbidden) {
    return {
      header: { id: eventId, title: "", startsAt: null, endsAt: null, venueName: null, currency: null },
      adminDetail: null,
    };
  }
  return null;
}

function sortForOperations(events: EventHeader[]): EventHeader[] {
  const now = Date.now();
  const ended = (e: EventHeader) =>
    (e.endsAt ? new Date(e.endsAt).getTime() : new Date(e.startsAt ?? 0).getTime()) < now;
  const time = (e: EventHeader) => (e.startsAt ? new Date(e.startsAt).getTime() : 0);
  // Upcoming / live first (soonest first), then past events (most recent first).
  return [...events].sort((a, b) => {
    const ea = ended(a);
    const eb = ended(b);
    if (ea !== eb) return ea ? 1 : -1;
    return ea ? time(b) - time(a) : time(a) - time(b);
  });
}

/**
 * Events the current user can operate on (line-up, voting, door). Admins get
 * the full list (route 75). Other roles get the organizer's published events
 * (public organizer route) merged with the events their own routes expose:
 * song suggestions (108, dj) and the check-in summary (94, entrance_manager).
 */
export async function getManageableEvents(): Promise<EventHeader[]> {
  try {
    const { items } = await adminApiCall<ApiItems<ApiAdminEvent>>("/v1/admin/events");
    return sortForOperations(items.map(headerFromAdminEvent));
  } catch (error) {
    if (!isApiError(error)) throw error;
  }

  const byId = new Map<string, EventHeader>();
  const add = (header: EventHeader) => {
    const existing = byId.get(header.id);
    // Prefer the richer entry (one with dates).
    if (!existing || (!existing.startsAt && header.startsAt)) byId.set(header.id, header);
  };

  const [context, suggestions, summary] = await Promise.all([
    adminApiCall<ApiAdminContext>("/v1/admin/me/context").catch(() => null),
    adminApiCall<ApiItems<ApiSongSuggestion>>("/v1/admin/song-suggestions").catch(() => null),
    adminApiCall<ApiItems<ApiCheckinSummaryItem>>("/v1/admin/attendees/checkin-summary").catch(
      () => null,
    ),
  ]);

  const organizerId = context?.organizer?.id;
  if (organizerId) {
    try {
      const { items } = await publicApiCall<ApiItems<ApiPublicEventCard>>(
        `/v1/public/organizers/${organizerId}/events`,
        { query: { limit: 100 } },
      );
      items.forEach((e) => add(headerFromPublicEvent(e)));
    } catch {
      // Keep whatever the role-specific routes give.
    }
  }

  for (const s of suggestions?.items ?? []) {
    add({ id: s.eventId, title: s.eventTitle, startsAt: null, endsAt: null, venueName: null, currency: null });
  }
  for (const s of summary?.items ?? []) {
    add({ id: s.eventId, title: s.eventTitle, startsAt: null, endsAt: null, venueName: null, currency: null });
  }

  return sortForOperations([...byId.values()]);
}
