// Phase 4 § L.4–L.5: artists (routes 172–174) and event line-ups (141, 175).

import { adminApiCall, isNotFound } from "@/lib/api/client";
import type { ApiAdminArtist, ApiCursorPage, ApiLineupResponse } from "@/lib/api/types";
import { mapArtists, mapLineup } from "@/lib/mappers/artists";
import type { Artist, LineupEntry } from "@/types";

/** Route 172 — global artist search (not organizer-scoped). */
export async function searchArtists(q?: string, limit = 50): Promise<Artist[]> {
  const page = await adminApiCall<ApiCursorPage<ApiAdminArtist>>("/v1/admin/artists", {
    query: { q: q?.trim() ? q.trim() : undefined, limit },
  });
  return mapArtists(page.items);
}

/** Route 141 — current line-up of an event. Empty when the event has none. */
export async function getEventLineup(eventId: string): Promise<LineupEntry[]> {
  try {
    const response = await adminApiCall<ApiLineupResponse>(`/v1/events/${eventId}/lineup`);
    return mapLineup(response);
  } catch (error) {
    if (isNotFound(error)) return [];
    throw error;
  }
}
