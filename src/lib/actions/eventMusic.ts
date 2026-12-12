"use server";

// Phase 4 § J.1 / § L.6–L.8: music settings (PATCH route 79 with only
// `musicSettings`, allowed for `dj`), vote lists (176–179) and the venue
// code (180–181).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminApiCall } from "@/lib/api/client";
import {
  toActionFailure,
  validationFailure,
  type ActionFailure,
} from "@/lib/api/actionError";
import type {
  ApiDeezerTrackInput,
  ApiVenueCode,
  ApiVoteList,
  ApiVoteListCreateInput,
} from "@/lib/api/types";
import { getVenueCode, getVoteLists } from "@/lib/data/eventMusic";
import { mapVenueCode, mapVoteList } from "@/lib/mappers/eventMusic";
import type { MusicSettings, VenueCode, VoteList } from "@/types";

// ---------------------------------------------------------------------------
// Music settings
// ---------------------------------------------------------------------------

const musicSettingsSchema = z.object({
  musicMode: z.enum(["both", "suggest", "vote", "none"]),
  suggestionsCloseAt: z
    .string()
    .nullable()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid date")
    .transform((v) => (v ? new Date(v).toISOString() : null)),
  suggestionsPerUser: z.coerce
    .number()
    .int()
    .min(1, "Between 1 and 10")
    .max(10, "Between 1 and 10"),
  votingRequiresTicket: z.boolean(),
});

export type UpdateMusicSettingsResult =
  | { success: true; settings: MusicSettings }
  | ActionFailure;

export async function updateMusicSettingsAction(
  eventId: string,
  input: MusicSettings,
): Promise<UpdateMusicSettingsResult> {
  const parsed = musicSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return validationFailure(parsed.error.errors[0]?.message ?? "Invalid settings");
  }
  try {
    await adminApiCall(`/v1/admin/events/${eventId}`, {
      method: "PATCH",
      body: { musicSettings: parsed.data },
    });
    revalidatePath(`/events/${eventId}`);
    revalidatePath(`/events/${eventId}/music`);
    return { success: true, settings: parsed.data };
  } catch (err) {
    console.error("[updateMusicSettingsAction]", err);
    return toActionFailure(err, "Failed to save music settings");
  }
}

// ---------------------------------------------------------------------------
// Vote lists
// ---------------------------------------------------------------------------

export type VoteListsResult = { success: true; voteLists: VoteList[] } | ActionFailure;

/** Re-read route 176 (live vote counts while a list is open). */
export async function refreshVoteListsAction(eventId: string): Promise<VoteListsResult> {
  try {
    return { success: true, voteLists: await getVoteLists(eventId) };
  } catch (err) {
    return toActionFailure(err, "Failed to load vote lists");
  }
}

const deezerTrackSchema = z.object({
  deezerTrackId: z.string().min(1),
  trackTitle: z.string().min(1),
  artistName: z.string().min(1),
  deezerArtistId: z.string().nullable(),
  deezerAlbumId: z.string().nullable(),
  albumTitle: z.string().nullable(),
  artworkUrl: z.string().nullable(),
  deezerLink: z.string().nullable(),
  previewUrl: z.string().nullable(),
  durationSec: z.number().int().nullable(),
});

const optionalIso = z
  .string()
  .nullable()
  .optional()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid date")
  .transform((v) => (v ? new Date(v).toISOString() : null));

const voteListSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  votesPerUser: z.coerce.number().int().min(1).max(20),
  trackIds: z.array(z.string()).optional(),
  fromSuggestionIds: z.array(z.string()).optional(),
  tracks: z.array(deezerTrackSchema).optional(),
  opensAt: optionalIso,
  closesAt: optionalIso,
});

export type VoteListInput = z.input<typeof voteListSchema>;

function compactBody(data: z.output<typeof voteListSchema>): ApiVoteListCreateInput {
  return {
    title: data.title,
    votesPerUser: data.votesPerUser,
    ...(data.trackIds ? { trackIds: data.trackIds } : {}),
    ...(data.fromSuggestionIds?.length ? { fromSuggestionIds: data.fromSuggestionIds } : {}),
    ...(data.tracks?.length ? { tracks: data.tracks } : {}),
    ...(data.opensAt ? { opensAt: data.opensAt } : {}),
    closesAt: data.closesAt,
  };
}

export type VoteListMutationResult = { success: true; voteList: VoteList | null } | ActionFailure;

/** Route 177 → 201. */
export async function createVoteListAction(
  eventId: string,
  input: VoteListInput,
): Promise<VoteListMutationResult> {
  const parsed = voteListSchema.safeParse(input);
  if (!parsed.success) {
    return validationFailure(parsed.error.errors[0]?.message ?? "Invalid vote list");
  }
  try {
    const created = await adminApiCall<ApiVoteList | undefined>(
      `/v1/admin/events/${eventId}/vote-lists`,
      { method: "POST", body: compactBody(parsed.data) },
    );
    return { success: true, voteList: created ? mapVoteList(created) : null };
  } catch (err) {
    console.error("[createVoteListAction]", err);
    return toActionFailure(err, "Failed to create vote list");
  }
}

/**
 * Route 178 — edit title / limits / tracks. When `trackIds` is sent it is
 * the full list of tracks to keep (removals); new tracks ride along in
 * `fromSuggestionIds` / `tracks`.
 */
export async function updateVoteListAction(
  voteListId: string,
  input: VoteListInput,
): Promise<VoteListMutationResult> {
  const parsed = voteListSchema.safeParse(input);
  if (!parsed.success) {
    return validationFailure(parsed.error.errors[0]?.message ?? "Invalid vote list");
  }
  try {
    const updated = await adminApiCall<ApiVoteList | undefined>(
      `/v1/admin/vote-lists/${voteListId}`,
      { method: "PATCH", body: compactBody(parsed.data) },
    );
    return { success: true, voteList: updated ? mapVoteList(updated) : null };
  } catch (err) {
    console.error("[updateVoteListAction]", err);
    return toActionFailure(err, "Failed to update vote list");
  }
}

/** Route 178 with `{ status }`. A second open list on the event → 409. */
export async function setVoteListStatusAction(
  voteListId: string,
  status: "open" | "closed",
): Promise<VoteListMutationResult> {
  try {
    const updated = await adminApiCall<ApiVoteList | undefined>(
      `/v1/admin/vote-lists/${voteListId}`,
      { method: "PATCH", body: { status } },
    );
    return { success: true, voteList: updated ? mapVoteList(updated) : null };
  } catch (err) {
    console.error("[setVoteListStatusAction]", err);
    return toActionFailure(err, "Failed to change vote list status");
  }
}

/** Route 179 — drafts only → 204. */
export async function deleteVoteListAction(
  voteListId: string,
): Promise<{ success: true } | ActionFailure> {
  try {
    await adminApiCall(`/v1/admin/vote-lists/${voteListId}`, { method: "DELETE" });
    return { success: true };
  } catch (err) {
    console.error("[deleteVoteListAction]", err);
    return toActionFailure(err, "Failed to delete vote list");
  }
}

// ---------------------------------------------------------------------------
// Deezer search (tracks added directly to a vote list, § L.7 `tracks`)
// ---------------------------------------------------------------------------

type DeezerSearchItem = {
  id?: number | string;
  title?: string;
  duration?: number;
  link?: string;
  preview?: string;
  artist?: { id?: number | string; name?: string };
  album?: { id?: number | string; title?: string; cover_medium?: string };
};

export type DeezerSearchResult =
  | { success: true; tracks: ApiDeezerTrackInput[] }
  | ActionFailure;

/** Public Deezer search (no key), the same catalogue the app suggests from. */
export async function searchDeezerTracksAction(q: string): Promise<DeezerSearchResult> {
  const query = q.trim();
  if (query.length < 2) return { success: true, tracks: [] };
  try {
    const res = await fetch(
      `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=15`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error(`Deezer search failed (${res.status})`);
    const body = (await res.json()) as { data?: DeezerSearchItem[] };
    const tracks = (body.data ?? [])
      .filter((t) => t.id != null && t.title && t.artist?.name)
      .map(
        (t): ApiDeezerTrackInput => ({
          deezerTrackId: String(t.id),
          trackTitle: t.title!,
          artistName: t.artist!.name!,
          deezerArtistId: t.artist?.id != null ? String(t.artist.id) : null,
          deezerAlbumId: t.album?.id != null ? String(t.album.id) : null,
          albumTitle: t.album?.title ?? null,
          artworkUrl: t.album?.cover_medium ?? null,
          deezerLink: t.link ?? null,
          previewUrl: t.preview ?? null,
          durationSec: typeof t.duration === "number" ? t.duration : null,
        }),
      );
    return { success: true, tracks };
  } catch (err) {
    console.error("[searchDeezerTracksAction]", err);
    return toActionFailure(err, "Deezer search failed");
  }
}

// ---------------------------------------------------------------------------
// Venue code (180–181)
// ---------------------------------------------------------------------------

export type VenueCodeResult = { success: true; venueCode: VenueCode | null } | ActionFailure;

export async function getVenueCodeAction(eventId: string): Promise<VenueCodeResult> {
  try {
    return { success: true, venueCode: await getVenueCode(eventId) };
  } catch (err) {
    return toActionFailure(err, "Failed to load the venue code");
  }
}

/** Route 181. Falls back to re-reading route 180 if the body is empty. */
export async function rotateVenueCodeAction(eventId: string): Promise<VenueCodeResult> {
  try {
    const raw = await adminApiCall<ApiVenueCode | undefined>(
      `/v1/admin/events/${eventId}/venue-code/rotate`,
      { method: "POST", body: {} },
    );
    const venueCode = mapVenueCode(raw) ?? (await getVenueCode(eventId));
    return { success: true, venueCode };
  } catch (err) {
    console.error("[rotateVenueCodeAction]", err);
    return toActionFailure(err, "Failed to rotate the venue code");
  }
}
