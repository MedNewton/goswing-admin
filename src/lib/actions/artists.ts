"use server";

// Phase 4 § L.4–L.5: artists (routes 172–174) and line-up (route 175).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminApiCall, isApiError, publicApiCall } from "@/lib/api/client";
import {
  toActionFailure,
  validationFailure,
  type ActionFailure,
} from "@/lib/api/actionError";
import type {
  ApiArtistInput,
  ApiArtistUpsertResult,
  ApiItems,
  ApiLineupInputItem,
  ApiLineupResponse,
  ApiTag,
} from "@/lib/api/types";
import { searchArtists } from "@/lib/data/artists";
import { mapLineup } from "@/lib/mappers/artists";
import type { Artist, LineupEntry } from "@/types";

// ---------------------------------------------------------------------------
// Search (172)
// ---------------------------------------------------------------------------

export type SearchArtistsResult = { success: true; artists: Artist[] } | ActionFailure;

export async function searchArtistsAction(q: string): Promise<SearchArtistsResult> {
  try {
    return { success: true, artists: await searchArtists(q, 20) };
  } catch (err) {
    console.error("[searchArtistsAction]", err);
    return toActionFailure(err, "Failed to search artists");
  }
}

// ---------------------------------------------------------------------------
// Genres (music_style tags) for the artist form
// ---------------------------------------------------------------------------

export type GenreOption = { id: string; label: string };

/**
 * `music_style` tags. Route 73 is admin-only, so `dj` callers fall back to
 * the public tag list.
 */
export async function fetchMusicGenresAction(): Promise<GenreOption[]> {
  const toOptions = (items: readonly ApiTag[]) =>
    items
      .filter((t) => t.type === "music_style")
      .map((t) => ({ id: t.id, label: t.label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  try {
    const { items } = await adminApiCall<ApiItems<ApiTag>>("/v1/admin/tags");
    return toOptions(items);
  } catch {
    try {
      const { items } = await publicApiCall<ApiItems<ApiTag>>("/v1/public/tags", {
        query: { type: "music_style" },
      });
      return toOptions(items);
    } catch {
      return [];
    }
  }
}

// ---------------------------------------------------------------------------
// Create / update (173–174)
// ---------------------------------------------------------------------------

function emptyToNull(value: string | null | undefined): string | null {
  if (!value) return null;
  return value;
}

const optionalText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform(emptyToNull);

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Invalid URL")
  .transform(emptyToNull);

const artistSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  kind: z.enum(["dj", "band", "live_act", "singer", "other"]),
  genres: z.array(z.string()).max(5, "At most 5 genres").default([]),
  city: optionalText,
  avatarUrl: optionalUrl,
  spotifyArtistId: optionalText,
  links: z
    .object({
      spotifyUrl: optionalUrl,
      appleMusicUrl: optionalUrl,
      soundcloudUrl: optionalUrl,
      youtubeUrl: optionalUrl,
      instagramHandle: z
        .string()
        .trim()
        .max(60)
        .optional()
        .transform((v) => (v ? v.replace(/^@/, "") : null)),
      websiteUrl: optionalUrl,
    })
    .default({}),
});

export type ArtistFormInput = z.input<typeof artistSchema>;

function toApiArtistInput(data: z.output<typeof artistSchema>): ApiArtistInput {
  return {
    name: data.name,
    kind: data.kind,
    genres: data.genres,
    city: data.city,
    avatarUrl: data.avatarUrl,
    spotifyArtistId: data.spotifyArtistId,
    links: data.links,
  };
}

export type CreateArtistResult =
  | { success: true; artistId: string; created: boolean; artist: Artist | null }
  | ActionFailure;

/** Get-or-create on the normalised name: `created: false` means it existed. */
export async function createArtistAction(input: ArtistFormInput): Promise<CreateArtistResult> {
  const parsed = artistSchema.safeParse(input);
  if (!parsed.success) {
    return validationFailure(parsed.error.errors[0]?.message ?? "Invalid artist");
  }
  try {
    const result = await adminApiCall<ApiArtistUpsertResult>("/v1/admin/artists", {
      method: "POST",
      body: toApiArtistInput(parsed.data),
    });
    // Read the card back so the picker shows what the server stored.
    const matches = await searchArtists(parsed.data.name, 20).catch(() => []);
    const artist = matches.find((a) => a.id === result.artistId) ?? null;
    revalidatePath("/artists");
    return {
      success: true,
      artistId: result.artistId,
      created: result.created !== false,
      artist,
    };
  } catch (err) {
    console.error("[createArtistAction]", err);
    return toActionFailure(err, "Failed to create artist");
  }
}

export type UpdateArtistResult = { success: true } | ActionFailure;

/** Only the creating organizer, and only while unclaimed (else 403). */
export async function updateArtistAction(
  artistId: string,
  input: ArtistFormInput,
): Promise<UpdateArtistResult> {
  const parsed = artistSchema.safeParse(input);
  if (!parsed.success) {
    return validationFailure(parsed.error.errors[0]?.message ?? "Invalid artist");
  }
  try {
    await adminApiCall(`/v1/admin/artists/${artistId}`, {
      method: "PATCH",
      body: toApiArtistInput(parsed.data),
    });
    revalidatePath("/artists");
    return { success: true };
  } catch (err) {
    console.error("[updateArtistAction]", err);
    return toActionFailure(err, "Failed to update artist");
  }
}

// ---------------------------------------------------------------------------
// Line-up (175)
// ---------------------------------------------------------------------------

const isoOrNull = z
  .string()
  .nullable()
  .optional()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), "Invalid date")
  .transform((v) => (v ? new Date(v).toISOString() : null));

const lineupItemSchema = z
  .object({
    artistId: z.string().min(1),
    role: z
      .string()
      .trim()
      .max(80)
      .nullable()
      .optional()
      .transform(emptyToNull),
    setStartsAt: isoOrNull,
    setEndsAt: isoOrNull,
    isHeadliner: z.boolean().default(false),
  })
  .refine(
    (item) => !item.setStartsAt || !item.setEndsAt || item.setStartsAt < item.setEndsAt,
    { message: "Set end must be after set start" },
  );

export type LineupItemInput = z.input<typeof lineupItemSchema>;

function parseLineupInput(
  items: LineupItemInput[],
): { ok: true; lineup: ApiLineupInputItem[] } | { ok: false; error: string } {
  const parsed = z.array(lineupItemSchema).max(50).safeParse(items);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? "Invalid line-up" };
  }
  return { ok: true, lineup: parsed.data };
}

export type SaveLineupResult = { success: true; lineup: LineupEntry[] } | ActionFailure;

/**
 * Replace the whole line-up; array order is the running order. The spec says
 * the body is "the same array as § L.1 `lineup`", sent here as `{ lineup }`.
 */
export async function saveLineupAction(
  eventId: string,
  items: LineupItemInput[],
): Promise<SaveLineupResult> {
  const parsed = parseLineupInput(items);
  if (!parsed.ok) return validationFailure(parsed.error);
  try {
    const response = await adminApiCall<ApiLineupResponse>(
      `/v1/admin/events/${eventId}/lineup`,
      { method: "PUT", body: { lineup: parsed.lineup } },
    );
    revalidatePath(`/events/${eventId}`);
    return { success: true, lineup: mapLineup(response) };
  } catch (err) {
    console.error("[saveLineupAction]", err);
    if (isApiError(err) && err.code === "validation_failed") {
      return toActionFailure(err, "Invalid line-up");
    }
    return toActionFailure(err, "Failed to save line-up");
  }
}
