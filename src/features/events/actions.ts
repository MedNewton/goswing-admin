"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall, attempt, isApiError } from "@/lib/api/client";
import { normalizeUploadUrl } from "@/lib/api/uploadUrl";
import { placesKey } from "@/lib/mobile/googlePlaces";
import { getWorkspace } from "@/workspace/context";
import { LEGACY_EVENT_KEYS, LEGACY_TIER_KEYS, SERIES_EXCLUDED_KEYS, type EventBody } from "./formModel";
import { normalizeSeries, normalizeSeriesResult } from "./normalize";
import type { ActionResult, RepeatFreq, SeriesResult } from "./types";

const ID = /^[\w-]{1,64}$/;
const fail = (code: string, message = "", details?: unknown): ActionResult<never> => ({ ok: false, code, message, details });

function fromAttempt(r: { status: string; code?: string; message?: string; details?: unknown }): ActionResult<never> {
  if (r.status === "missing") return fail("missing");
  if (r.status === "forbidden") return fail(r.code ?? "forbidden", "", r.details);
  if (r.status === "notFound") return fail("not_found");
  return fail(r.code ?? "error", r.message ?? "", r.details);
}

function refreshEvents(id?: string) {
  revalidatePath("/workspace/events");
  if (id) revalidatePath(`/workspace/events/${id}`);
}

/* ------------------------------------------------------------- save (78/79) */

const ISO_REJECTED = /must be an ISO datetime/i;
const toOdoo = (iso: unknown) => (typeof iso === "string" ? iso.slice(0, 19).replace("T", " ") : iso);

function legacyBody(body: EventBody) {
  const out: Record<string, unknown> = {};
  for (const k of LEGACY_EVENT_KEYS) if (k in body) out[k] = (body as Record<string, unknown>)[k];
  out.ticketTiers = body.ticketTiers.map((t) => {
    const tier: Record<string, unknown> = {};
    for (const k of LEGACY_TIER_KEYS) if (k in t) tier[k] = (t as Record<string, unknown>)[k];
    return tier;
  });
  const m = body.musicSettings;
  out.musicSettings = { musicMode: m.musicMode, suggestionsCloseAt: m.suggestionsCloseAt, suggestionsPerUser: m.suggestionsPerUser, votingRequiresTicket: m.votingRequiresTicket };
  return out;
}

async function send<T>(path: string, method: "POST" | "PATCH", body: Record<string, unknown>): Promise<T> {
  try {
    return await adminApiCall<T>(path, { method, body });
  } catch (err) {
    // Backend bug B1: ISO datetimes refused; retry once in Odoo's format.
    if (!isApiError(err) || err.code !== "validation_failed" || !ISO_REJECTED.test(err.message)) throw err;
    const fixed: Record<string, unknown> = { ...body };
    for (const k of ["startsAt", "endsAt", "doorsOpenAt", "lastEntryAt", "publishAt"]) if (fixed[k]) fixed[k] = toOdoo(fixed[k]);
    return adminApiCall<T>(path, { method, body: fixed });
  }
}

const NEW_FIELDS = /shortDescription|dressCode|visibility|notifyFollowers|refundPolicy|waitlistEnabled|staff|doorNotes|publishAt|recurrence|kind|validUntil|drinks|admitsCount|qrMode|waves|validDays|zones|studentPrice|fastTrack|groupPack|duo|salesEndAfterQty|opensNextOnEnd|votingOpens|managedBy|unknown|unexpected|not allowed/i;

/**
 * Create (78) or update (79). On today's server, Phase 5 fields may be refused
 * as unknown: the call is then retried once with the fields it understands.
 */
export async function saveEventAction(body: EventBody, eventId: string | null): Promise<ActionResult<{ eventId: string; degraded: boolean; occurrences: number }>> {
  if (eventId && !ID.test(eventId)) return fail("not_found");
  const path = eventId ? `/v1/admin/events/${eventId}` : "/v1/admin/events";
  const method = eventId ? "PATCH" : "POST";
  const full = body as unknown as Record<string, unknown>;
  try {
    // Route 78 with `recurrence` also returns `seriesId` and `occurrencesCreated` (§ G.16).
    const r = await send<{ eventId?: string; event?: { id?: string }; occurrencesCreated?: number }>(path, method, full);
    const id = eventId ?? r?.eventId ?? r?.event?.id ?? "";
    refreshEvents(id);
    const occurrences = typeof r?.occurrencesCreated === "number" ? r.occurrencesCreated : 1;
    return { ok: true, data: { eventId: id, degraded: false, occurrences } };
  } catch (err) {
    if (isApiError(err) && err.status === 422 && err.code === "validation_failed" && NEW_FIELDS.test(`${err.message} ${JSON.stringify(err.details ?? "")}`)) {
      try {
        const r = await send<{ eventId?: string }>(path, method, legacyBody(body));
        const id = eventId ?? r?.eventId ?? "";
        refreshEvents(id);
        return { ok: true, data: { eventId: id, degraded: true, occurrences: 1 } };
      } catch (err2) {
        if (isApiError(err2)) return fail(err2.code, err2.message, err2.details);
        return fail("network", err2 instanceof Error ? err2.message : "");
      }
    }
    if (isApiError(err)) return fail(err.code, err.message, err.details);
    if (err && typeof err === "object" && "digest" in err) throw err;
    return fail("network", err instanceof Error ? err.message : "");
  }
}

/* -------------------------------------------------------- uploads / tags */

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

/** Route 115: `kind` eventHero (cover) or eventGallery (photos & videos). */
export async function uploadEventMediaAction(formData: FormData): Promise<ActionResult<{ url: string; mediaType: "image" | "video" }>> {
  const file = formData.get("file");
  const kind = formData.get("kind") === "eventGallery" ? "eventGallery" : "eventHero";
  if (!(file instanceof File)) return fail("no_file");
  const isImage = IMAGE_TYPES.includes(file.type);
  const isVideo = kind === "eventGallery" && VIDEO_TYPES.includes(file.type);
  if (!isImage && !isVideo) return fail("file_type");
  if (file.size > (isVideo ? 50 : 5) * 1024 * 1024) return fail("file_size");
  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);
  const r = await attempt(() => adminApiCall<{ url: string; mediaType?: "image" | "video" }>("/v1/admin/uploads", { method: "POST", body: form }));
  if (r.status !== "ok") return fromAttempt(r);
  return { ok: true, data: { url: normalizeUploadUrl(r.data.url), mediaType: r.data.mediaType ?? (isVideo ? "video" : "image") } };
}

/** Route 74: custom tag ("Add your own", ≤ 24 chars). */
export async function createTagAction(type: string, label: string): Promise<ActionResult<{ id: string; label: string; type: string }>> {
  const clean = label.trim().slice(0, 24);
  if (!clean || !["party_type", "music_style", "extra_service"].includes(type)) return fail("validation_failed");
  const r = await attempt(() => adminApiCall<{ id: string; label: string; type: string }>("/v1/admin/tags", { method: "POST", body: { type, label: clean } }));
  if (r.status !== "ok") return fromAttempt(r);
  return { ok: true, data: { id: r.data.id, label: r.data.label, type: r.data.type } };
}

/* -------------------------------------------------------------- places */

export type VenueHit = { id: string; name: string; venueType: string | null; area: string | null; city: string | null; capacity: number | null };

/** Route 128 `?q=&hostable=true`: GooSwing venues an organizer can ask to host. */
export async function searchVenuesAction(q: string): Promise<ActionResult<VenueHit[]>> {
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return { ok: true, data: [] };
  const r = await attempt(() =>
    adminApiCall<{ items?: { id: string; name: string; venueType?: string | null; area?: string | null; city?: string | null; capacity?: number | null; organizerId?: string | null }[] }>("/v1/venues", {
      query: { q: query, hostable: true, limit: 8 },
    }),
  );
  if (r.status !== "ok") return fromAttempt(r);
  return {
    ok: true,
    data: (r.data.items ?? []).map((v) => ({ id: v.id, name: v.name, venueType: v.venueType ?? null, area: v.area ?? null, city: v.city ?? null, capacity: v.capacity ?? null })),
  };
}

export type PlaceHit = { placeId: string; name: string; address: string | null; city: string | null; lat: number; lng: number };

type RawPlace = {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude: number; longitude: number };
  addressComponents?: { longText?: string; types?: string[] }[];
};

const placeCache = new Map<string, { at: number; hits: PlaceHit[] }>();

/** Google Places Text Search (same server key as the mobile places routes). */
export async function searchPlacesAction(q: string, lang: "fr" | "en"): Promise<ActionResult<PlaceHit[]>> {
  const query = q.trim().slice(0, 120);
  if (query.length < 3) return { ok: true, data: [] };
  const key = placesKey();
  if (!key) return fail("missing");
  const ck = `${lang}:${query.toLowerCase()}`;
  const cached = placeCache.get(ck);
  if (cached && Date.now() - cached.at < 3600_000) return { ok: true, data: cached.hits };
  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.location,places.addressComponents",
      },
      body: JSON.stringify({ textQuery: query, languageCode: lang, maxResultCount: 6 }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return fail("upstream_unavailable");
    const json = (await res.json()) as { places?: RawPlace[] };
    const hits = (json.places ?? [])
      .filter((p) => p.location)
      .map((p) => ({
        placeId: p.id,
        name: p.displayName?.text ?? "",
        address: p.shortFormattedAddress ?? p.formattedAddress ?? null,
        city: p.addressComponents?.find((c) => c.types?.includes("locality"))?.longText ?? null,
        lat: p.location!.latitude,
        lng: p.location!.longitude,
      }));
    if (placeCache.size > 500) placeCache.clear();
    placeCache.set(ck, { at: Date.now(), hits });
    return { ok: true, data: hits };
  } catch {
    return fail("upstream_unavailable");
  }
}

/* ------------------------------------------------------- event actions */

/** Route 267. `missing` → the client opens the form prefilled instead. */
export async function duplicateEventAction(sourceId: string, startsAt: string, copy: string[]): Promise<ActionResult<{ eventId: string }>> {
  if (!ID.test(sourceId)) return fail("not_found");
  const allowed = copy.filter((c) => ["tickets", "music", "media", "team"].includes(c));
  const r = await attempt(() => adminApiCall<{ eventId: string }>(`/v1/admin/events/${sourceId}/duplicate`, { method: "POST", body: { startsAt, copy: allowed } }));
  if (r.status !== "ok") return fromAttempt(r);
  refreshEvents();
  return { ok: true, data: { eventId: r.data.eventId } };
}

/** Route 268: pause / resume sales. */
export async function setSalesAction(eventId: string, paused: boolean): Promise<ActionResult<{ salesPaused: boolean }>> {
  if (!ID.test(eventId)) return fail("not_found");
  const r = await attempt(() => adminApiCall<{ salesPaused: boolean }>(`/v1/admin/events/${eventId}/sales`, { method: "POST", body: { paused } }));
  if (r.status !== "ok") return fromAttempt(r);
  refreshEvents(eventId);
  return { ok: true, data: { salesPaused: r.data.salesPaused ?? paused } };
}

export type CancelPreview = { reservationsCount: number; ticketsCount: number; freeTickets: number; releasedUnpaidTickets: number; hostingVenueName: string | null };

/** Route 269 (only the booking counts are used: no money in test mode). */
export async function cancelPreviewAction(eventId: string): Promise<ActionResult<CancelPreview>> {
  if (!ID.test(eventId)) return fail("not_found");
  const r = await attempt(() => adminApiCall<Partial<CancelPreview>>(`/v1/admin/events/${eventId}/cancel-preview`));
  if (r.status !== "ok") return fromAttempt(r);
  return {
    ok: true,
    data: {
      reservationsCount: r.data.reservationsCount ?? 0,
      ticketsCount: r.data.ticketsCount ?? 0,
      freeTickets: r.data.freeTickets ?? 0,
      releasedUnpaidTickets: r.data.releasedUnpaidTickets ?? 0,
      hostingVenueName: r.data.hostingVenueName ?? null,
    },
  };
}

const REASONS = ["artist_cancelled", "venue_issue", "low_sales", "weather", "other"];

/** Route 270, else route 79 `status: "cancelled"` (live, same server logic per § G.8b). */
export async function cancelEventAction(eventId: string, reason: string, message: string, idempotencyKey: string): Promise<ActionResult<{ cancelledReservations: number | null }>> {
  if (!ID.test(eventId)) return fail("not_found");
  const msg = message.trim().slice(0, 2000);
  if (!REASONS.includes(reason) || !msg) return fail("validation_failed");
  const r = await attempt(() =>
    adminApiCall<{ cancelledReservations?: number }>(`/v1/admin/events/${eventId}/cancel`, {
      method: "POST",
      body: { reason, message: msg },
      headers: { "Idempotency-Key": idempotencyKey.slice(0, 64) },
    }),
  );
  if (r.status === "ok") {
    refreshEvents(eventId);
    return { ok: true, data: { cancelledReservations: r.data.cancelledReservations ?? null } };
  }
  if (r.status !== "missing") return fromAttempt(r);
  const legacy = await attempt(() => adminApiCall<unknown>(`/v1/admin/events/${eventId}`, { method: "PATCH", body: { status: "cancelled" } }));
  if (legacy.status !== "ok") return fromAttempt(legacy);
  refreshEvents(eventId);
  return { ok: true, data: { cancelledReservations: null } };
}

/** Route 265: a 60-min link to see a draft or scheduled event as a guest. */
export async function previewLinkAction(eventId: string): Promise<ActionResult<{ url: string }>> {
  if (!ID.test(eventId)) return fail("not_found");
  const r = await attempt(() => adminApiCall<{ url: string }>(`/v1/admin/events/${eventId}/preview-link`, { method: "POST" }));
  if (r.status !== "ok") return fromAttempt(r);
  return { ok: true, data: { url: r.data.url } };
}

/** Route 266: "Preview in the app" (push to the caller's own phone). */
export async function previewPushAction(eventId: string): Promise<ActionResult<{ sentToDevices: number }>> {
  if (!ID.test(eventId)) return fail("not_found");
  const r = await attempt(() => adminApiCall<{ sentToDevices?: number }>(`/v1/admin/events/${eventId}/preview-push`, { method: "POST" }));
  if (r.status !== "ok") return fromAttempt(r);
  return { ok: true, data: { sentToDevices: r.data.sentToDevices ?? 0 } };
}

/* -------------------------------------------------------------- series */

const FREQS: RepeatFreq[] = ["weekly", "biweekly", "monthly"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Routes 272 / 273: owner and admin only (§ G.16b–c). */
async function canManageSeries() {
  const ws = await getWorkspace();
  return Boolean(ws?.partner) && (ws?.role === "owner" || ws?.role === "admin");
}

/** Every date of the series has its own page: refresh them all. */
function refreshSeries() {
  revalidatePath("/workspace/events", "layout");
}

async function patchSeries(seriesId: string, body: Record<string, unknown>): Promise<ActionResult<SeriesResult>> {
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/event-series/${seriesId}`, { method: "PATCH", body }));
  if (r.status !== "ok") return fromAttempt(r);
  refreshSeries();
  return { ok: true, data: normalizeSeriesResult(r.data) };
}

/**
 * Route 272 with `recurrence` only: a new end date (`null` = keep repeating).
 * The frequency is re-read from route 271 so the call never changes it (`422 freq_locked`).
 */
export async function setSeriesEndAction(seriesId: string, until: string | null, freq: RepeatFreq): Promise<ActionResult<SeriesResult>> {
  if (!ID.test(seriesId)) return fail("not_found");
  if (!(await canManageSeries())) return fail("forbidden");
  if (until !== null && !DAY.test(until)) return fail("validation_failed");
  const current = await attempt(() => adminApiCall<unknown>(`/v1/admin/event-series/${seriesId}`));
  const serverFreq = current.status === "ok" ? normalizeSeries(current.data, seriesId)?.freq : undefined;
  const keep = serverFreq ?? (FREQS.includes(freq) ? freq : null);
  if (!keep) return fail("validation_failed");
  return patchSeries(seriesId, { recurrence: { freq: keep, until } });
}

/**
 * Route 272 from the event form, "This and all future dates": `fields` (built by
 * `seriesFields`) go to `fromEventId` and every later date that is still open.
 */
export async function updateSeriesAction(seriesId: string, fromEventId: string, fields: Record<string, unknown>): Promise<ActionResult<SeriesResult>> {
  if (!ID.test(seriesId) || !ID.test(fromEventId)) return fail("not_found");
  if (!(await canManageSeries())) return fail("forbidden");
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) return fail("validation_failed");
  const clean: Record<string, unknown> = { ...fields };
  for (const k of SERIES_EXCLUDED_KEYS) delete clean[k];
  delete clean.recurrence;
  if (clean.startTime !== undefined && (typeof clean.startTime !== "string" || !/^\d{2}:\d{2}$/.test(clean.startTime))) delete clean.startTime;
  if (clean.durationMinutes !== undefined && (typeof clean.durationMinutes !== "number" || !Number.isInteger(clean.durationMinutes) || clean.durationMinutes <= 0)) delete clean.durationMinutes;
  return patchSeries(seriesId, { fromEventId, fields: clean });
}

/** Route 273: stop repeating. Future dates without bookings are deleted, the others are kept. */
export async function stopSeriesAction(seriesId: string): Promise<ActionResult<SeriesResult>> {
  if (!ID.test(seriesId)) return fail("not_found");
  if (!(await canManageSeries())) return fail("forbidden");
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/event-series/${seriesId}/stop`, { method: "POST" }));
  if (r.status !== "ok") return fromAttempt(r);
  refreshSeries();
  return { ok: true, data: normalizeSeriesResult(r.data) };
}
