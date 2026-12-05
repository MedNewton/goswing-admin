// Phase 4 § J.1 / § L.6–L.8: music settings, vote lists and the venue code.

import { adminApiCall, isNotFound } from "@/lib/api/client";
import type {
  ApiAdminEventDetail,
  ApiEventMusicState,
  ApiItems,
  ApiVenueCode,
  ApiVoteList,
} from "@/lib/api/types";
import {
  extractMusicSettings,
  mapMusicStateToSettings,
  mapVenueCode,
  mapVoteLists,
} from "@/lib/mappers/eventMusic";
import type { MusicSettings, VenueCode, VoteList } from "@/types";

export type MusicSettingsRead = {
  settings: MusicSettings | null;
  /** "admin" = full read (route 76); "public" = route 160, no walk-in flag. */
  source: "admin" | "public" | null;
};

/**
 * Current music settings. Route 76 carries all four fields; when the caller
 * cannot read it (role `dj`) route 160 gives three of them.
 */
export async function getMusicSettings(
  eventId: string,
  adminDetail: ApiAdminEventDetail | null,
): Promise<MusicSettingsRead> {
  const fromAdmin = extractMusicSettings(adminDetail);
  if (fromAdmin) return { settings: fromAdmin, source: "admin" };

  try {
    const state = await adminApiCall<ApiEventMusicState>(`/v1/events/${eventId}/music`);
    if (state && typeof state === "object" && "musicMode" in state) {
      return { settings: mapMusicStateToSettings(state), source: "public" };
    }
  } catch {
    // Fall through: the form starts from the defaults.
  }
  return { settings: null, source: null };
}

/** Route 176. */
export async function getVoteLists(eventId: string): Promise<VoteList[]> {
  const { items } = await adminApiCall<ApiItems<ApiVoteList>>(
    `/v1/admin/events/${eventId}/vote-lists`,
  );
  return mapVoteLists(items);
}

/** Route 180. Null when the event has no code (404). */
export async function getVenueCode(eventId: string): Promise<VenueCode | null> {
  try {
    const raw = await adminApiCall<ApiVenueCode>(`/v1/admin/events/${eventId}/venue-code`);
    return mapVenueCode(raw);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}
