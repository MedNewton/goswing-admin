"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall, isApiError } from "@/lib/api/client";
import { normalizeUploadUrl } from "@/lib/api/uploadUrl";
import { mapGallery, mapGalleryItem, mapTag, mapVenue } from "./api";
import { obj, str } from "./read";
import { fail, invalid, ok, type Result } from "./result";
import type { AdminVenue, GalleryItem, Tag } from "./types";

const ID = /^[\w-]{1,64}$/;
const vid = (id: string) => encodeURIComponent(id);

function refresh(venueId?: string) {
  revalidatePath("/workspace/venues");
  if (venueId) {
    revalidatePath(`/workspace/venues/${venueId}`);
    revalidatePath(`/workspace/venues/${venueId}/edit`);
  }
}

// ---------------------------------------------------------------------------
// Create / update (routes 82 / 84)
// ---------------------------------------------------------------------------

export type NewVenueInput = {
  name: string;
  venueType: string | null;
  capacity: number | null;
  addressLine1: string | null;
  postalCode: string | null;
  city: string | null;
  area: string | null;
  region: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
  googlePlaceId: string | null;
};

export async function createVenue(input: NewVenueInput): Promise<Result<{ id: string }>> {
  const name = input.name.trim();
  if (!name || name.length > 200) return invalid();
  if (!input.addressLine1?.trim() && !input.city?.trim()) return invalid();
  if (input.capacity !== null && (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 100_000)) return invalid();
  try {
    const res = obj(
      await adminApiCall<unknown>("/v1/admin/venues", {
        method: "POST",
        body: {
          name,
          venueType: input.venueType,
          capacity: input.capacity,
          addressLine1: (input.addressLine1 ?? "").trim() || null,
          postalCode: input.postalCode,
          city: (input.city ?? "").trim() || null,
          area: input.area,
          region: input.region,
          countryCode: input.countryCode,
          lat: input.lat,
          lng: input.lng,
          googlePlaceId: input.googlePlaceId,
        },
      }),
    );
    const id = str(res.venueId) ?? str(res.id) ?? "";
    refresh();
    return ok({ id });
  } catch (e) {
    return fail(e);
  }
}

/** Fields the edit form sends (PATCH semantics: absent = unchanged). */
export type VenuePatch = Partial<
  Pick<
    AdminVenue,
    | "name" | "venueType" | "priceLevel" | "capacity" | "minAge" | "entryPolicy" | "description" | "logoUrl" | "coverImageUrl"
    | "addressLine1" | "area" | "postalCode" | "city" | "region" | "countryCode" | "lat" | "lng" | "entranceNote" | "phone" | "email"
    | "websiteUrl" | "instagramHandle" | "tiktokHandle" | "facebookHandle" | "snapchatHandle" | "youtubeHandle" | "twitterHandle"
    | "googlePlaceId" | "openingHours" | "openingExceptions" | "refundPolicy" | "customPolicies"
  >
> & { tagIds?: string[] };

function checkPatch(p: VenuePatch): boolean {
  if (p.name !== undefined && (!p.name.trim() || p.name.length > 200)) return false;
  if (p.capacity != null && (!Number.isInteger(p.capacity) || p.capacity < 1 || p.capacity > 100_000)) return false;
  if (p.priceLevel != null && (p.priceLevel < 1 || p.priceLevel > 4)) return false;
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return false;
  if (p.entranceNote && p.entranceNote.length > 200) return false;
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (p.openingHours?.some((h) => h.day < 0 || h.day > 6 || !hhmm.test(h.opens) || !hhmm.test(h.closes))) return false;
  if (p.openingExceptions && p.openingExceptions.length > 60) return false;
  if (p.customPolicies?.some((r) => !r.title.trim() || r.title.length > 60 || r.description.length > 500)) return false;
  if (p.customPolicies && p.customPolicies.length > 20) return false;
  if (p.refundPolicy?.kind === "custom" && !p.refundPolicy.details?.trim()) return false;
  return true;
}

export async function updateVenue(id: string, patch: VenuePatch): Promise<Result<AdminVenue | null>> {
  if (!ID.test(id) || !checkPatch(patch)) return invalid();
  const body: Record<string, unknown> = { ...patch };
  if (typeof body.websiteUrl === "string" && body.websiteUrl && !/^https?:\/\//i.test(body.websiteUrl)) body.websiteUrl = `https://${body.websiteUrl}`;
  for (const k of ["instagramHandle", "tiktokHandle", "facebookHandle", "snapchatHandle", "youtubeHandle", "twitterHandle"]) {
    const val = body[k];
    if (typeof val === "string") body[k] = val.replace(/^@/, "").trim() || null;
  }
  try {
    const res = await adminApiCall<unknown>(`/v1/admin/venues/${vid(id)}`, { method: "PATCH", body });
    refresh(id);
    const venue = res && typeof res === "object" ? mapVenue(res) : null;
    return ok(venue?.id ? venue : null);
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Deactivate / reactivate (routes 282 / 283, owner only)
// ---------------------------------------------------------------------------

export async function deactivateVenue(id: string, confirmName: string): Promise<Result> {
  if (!ID.test(id) || !confirmName.trim()) return invalid();
  try {
    await adminApiCall(`/v1/admin/venues/${vid(id)}/deactivate`, { method: "POST", body: { confirmName: confirmName.trim() } });
    refresh(id);
    return ok();
  } catch (e) {
    return fail(e);
  }
}

export async function reactivateVenue(id: string): Promise<Result> {
  if (!ID.test(id)) return invalid();
  try {
    await adminApiCall(`/v1/admin/venues/${vid(id)}/reactivate`, { method: "POST" });
    refresh(id);
    return ok();
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Google Business Profile (routes 289–291, owner/admin)
// ---------------------------------------------------------------------------

export type GoogleSync = { syncedAt: string | null; newReviews: number | null; hoursUpdated: boolean | null };

const PLACE_ID = /^[\w-]{10,300}$/;

/** 502 `google_sync_failed` with `details.reason: "google_sync_disabled"` = the backend can't call Google yet. */
function googleFail(e: unknown) {
  const r = fail(e);
  if (!r.ok && r.code === "google_sync_failed" && str(obj(r.details).reason) === "google_sync_disabled") return { ...r, code: "google_sync_disabled" };
  return r;
}

function readSync(res: unknown): GoogleSync {
  const o = obj(res);
  return {
    syncedAt: str(o.syncedAt),
    newReviews: typeof o.newReviews === "number" && Number.isFinite(o.newReviews) ? o.newReviews : null,
    hoursUpdated: typeof o.hoursUpdated === "boolean" ? o.hoursUpdated : null,
  };
}

/** Route 289: connect (or replace) the Google place; the server runs a first sync at once. */
export async function connectGoogle(id: string, googlePlaceId: string): Promise<Result<GoogleSync>> {
  if (!ID.test(id) || !PLACE_ID.test(googlePlaceId)) return invalid();
  try {
    const res = await adminApiCall<unknown>(`/v1/admin/venues/${vid(id)}/google`, { method: "PUT", body: { googlePlaceId } });
    refresh(id);
    return ok(readSync(res));
  } catch (e) {
    return googleFail(e);
  }
}

/** Route 290: "Sync now" (once per 10 min per venue). */
export async function syncGoogle(id: string): Promise<Result<GoogleSync>> {
  if (!ID.test(id)) return invalid();
  try {
    const res = await adminApiCall<unknown>(`/v1/admin/venues/${vid(id)}/google/sync`, { method: "POST" });
    refresh(id);
    return ok(readSync(res));
  } catch (e) {
    return googleFail(e);
  }
}

/** Route 291: disconnect (204). The venue keeps its `googlePlaceId`. */
export async function disconnectGoogle(id: string): Promise<Result> {
  if (!ID.test(id)) return invalid();
  try {
    await adminApiCall(`/v1/admin/venues/${vid(id)}/google`, { method: "DELETE" });
    refresh(id);
    return ok();
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Uploads (route 115). New kinds (§ I.5) fall back to the live ones.
// ---------------------------------------------------------------------------

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

export type UploadKind = "venueLogo" | "venueCover" | "venueGallery" | "organizerImage" | "organizerGallery";

export async function uploadMedia(form: FormData): Promise<Result<{ url: string; mediaType: "image" | "video" }>> {
  const file = form.get("file");
  const rawKind = form.get("kind");
  const kind = (typeof rawKind === "string" ? rawKind : "") as UploadKind;
  if (!(file instanceof File)) return invalid();
  const isVideo = VIDEO_TYPES.includes(file.type);
  const isImage = IMAGE_TYPES.includes(file.type);
  const galleryKind = kind === "venueGallery" || kind === "organizerGallery";
  if (!isImage && !(isVideo && galleryKind)) return { ok: false, code: "bad_type", message: "" };
  if (isImage && file.size > 5 * 1024 * 1024) return { ok: false, code: "too_large", message: "" };
  if (isVideo && file.size > 50 * 1024 * 1024) return { ok: false, code: "too_large", message: "" };

  const primary = kind === "organizerGallery" ? (isVideo ? "organizerVideo" : "organizerImage") : kind;
  const fallback = isVideo ? "organizerVideo" : "organizerImage";
  const send = async (k: string) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", k);
    return obj(await adminApiCall<unknown>("/v1/admin/uploads", { method: "POST", body: fd }));
  };
  try {
    let res: Record<string, unknown>;
    try {
      res = await send(primary);
    } catch (e) {
      // Older servers only know organizerImage / organizerVideo (validation_failed on the kind).
      if (primary !== fallback && isApiError(e) && (e.status === 400 || e.status === 422)) res = await send(fallback);
      else throw e;
    }
    const url = str(res.url);
    if (!url) return { ok: false, code: "upload_failed", message: "" };
    return ok({ url: normalizeUploadUrl(url), mediaType: res.mediaType === "video" || isVideo ? "video" : "image" });
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Gallery: per venue (284–287) or, until those exist, the partner gallery (68–70, 288)
// ---------------------------------------------------------------------------

const galleryBase = (venueId: string | null) => (venueId ? `/v1/admin/venues/${vid(venueId)}/gallery` : "/v1/admin/organizer/gallery");

export async function addGalleryItem(venueId: string | null, url: string, mediaType: "image" | "video"): Promise<Result<GalleryItem>> {
  if ((venueId && !ID.test(venueId)) || !/^https?:\/\//.test(url)) return invalid();
  try {
    const res = await adminApiCall<unknown>(galleryBase(venueId), { method: "POST", body: { url, mediaType, caption: null } });
    const item = mapGalleryItem(res);
    if (venueId) refresh(venueId);
    revalidatePath("/workspace/page");
    return item ? ok(item) : { ok: false, code: "upload_failed", message: "" };
  } catch (e) {
    return fail(e);
  }
}

export async function removeGalleryItem(venueId: string | null, itemId: string): Promise<Result> {
  if ((venueId && !ID.test(venueId)) || !ID.test(itemId)) return invalid();
  try {
    await adminApiCall(`${galleryBase(venueId)}/${encodeURIComponent(itemId)}`, { method: "DELETE" });
    if (venueId) refresh(venueId);
    revalidatePath("/workspace/page");
    return ok();
  } catch (e) {
    return fail(e);
  }
}

export async function reorderGallery(venueId: string | null, itemIds: string[]): Promise<Result<GalleryItem[]>> {
  if ((venueId && !ID.test(venueId)) || itemIds.some((i) => !ID.test(i))) return invalid();
  try {
    const res = await adminApiCall<unknown>(`${galleryBase(venueId)}/order`, { method: "PUT", body: { itemIds } });
    if (venueId) refresh(venueId);
    revalidatePath("/workspace/page");
    return ok(mapGallery(res));
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Tags: custom tag (route 74)
// ---------------------------------------------------------------------------

export async function createTag(type: string, label: string): Promise<Result<Tag>> {
  const l = label.trim();
  if (!l || l.length > 24 || !/^(party_type|music_style|extra_service|audience|category)$/.test(type)) return invalid();
  try {
    const tag = mapTag(await adminApiCall<unknown>("/v1/admin/tags", { method: "POST", body: { type, label: l } }));
    return tag ? ok(tag) : invalid();
  } catch (e) {
    return fail(e);
  }
}

// ---------------------------------------------------------------------------
// Hosting requests (routes 277 / 278)
// ---------------------------------------------------------------------------

export async function approveHosting(id: string, opts: { useVenueDoorTeam: boolean; showOnVenuePage: boolean; shareRevenue: boolean; message: string }): Promise<Result> {
  if (!ID.test(id) || opts.message.length > 2000) return invalid();
  try {
    await adminApiCall(`/v1/admin/hosting-requests/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: { useVenueDoorTeam: opts.useVenueDoorTeam, showOnVenuePage: opts.showOnVenuePage, shareRevenue: opts.shareRevenue, message: opts.message.trim() || null },
    });
    refresh();
    return ok();
  } catch (e) {
    return fail(e);
  }
}

const REASONS = ["date_not_available", "not_a_fit", "capacity_too_large", "other"] as const;

export async function declineHosting(id: string, reason: string, message: string): Promise<Result> {
  const m = message.trim();
  if (!ID.test(id) || !(REASONS as readonly string[]).includes(reason) || !m || m.length > 2000) return invalid();
  try {
    await adminApiCall(`/v1/admin/hosting-requests/${encodeURIComponent(id)}/decline`, { method: "POST", body: { reason, message: m } });
    refresh();
    return ok();
  } catch (e) {
    return fail(e);
  }
}
