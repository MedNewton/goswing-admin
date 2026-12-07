"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { ACTIVE_ORG_COOKIE, adminApiCall, attempt, isApiError, isMissingRoute, publicApiCall } from "@/lib/api/client";
import { normalizeUploadUrl } from "@/lib/api/uploadUrl";
import { getPlatformBits } from "../platform";
import { isEmail, isWebsite, restoreState, defaultState, type VenueRef, type WizardState } from "./model";

type Fail<C extends string = string> = { ok: false; code: C; message: string };

// ── Draft (route 230) ─────────────────────────────────────────────────────

export type DraftResult = { ok: true; draftId: string } | Fail<"missing" | "error" | "unauthenticated">;

/** "Save & exit" and step changes. Route 230 may not be deployed: the wizard then keeps sessionStorage only. */
export async function saveDraftAction(input: { draftId: string | null; state: WizardState }): Promise<DraftResult> {
  const { userId } = await auth();
  if (!userId) return { ok: false, code: "unauthenticated", message: "Not signed in" };
  const state = restoreState(input.state, defaultState(input.state?.language === "en" ? "en" : "fr"));
  const r = await attempt(() =>
    adminApiCall<{ draftId: string }>("/v1/admin/me/onboarding/draft", {
      method: "PUT",
      body: { draftId: input.draftId, partnerType: state.kind, step: state.step, data: state },
    }),
  );
  if (r.status === "ok") return { ok: true, draftId: r.data.draftId };
  if (r.status === "missing") return { ok: false, code: "missing", message: "Draft route not available" };
  return { ok: false, code: "error", message: r.status === "error" ? r.message : r.status };
}

// ── Uploads (route 115, kinds avatar / organizerImage, § D.8) ────────────

export type UploadResult = { ok: true; url: string } | Fail<"type" | "size" | "missing" | "forbidden" | "error">;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function uploadImageAction(form: FormData): Promise<UploadResult> {
  const file = form.get("file");
  const kind = form.get("kind") === "avatar" ? "avatar" : "organizerImage";
  if (!(file instanceof File)) return { ok: false, code: "type", message: "No file" };
  if (!IMAGE_TYPES.includes(file.type)) return { ok: false, code: "type", message: "Use JPEG, PNG, WebP or GIF" };
  if (file.size > 5 * 1024 * 1024) return { ok: false, code: "size", message: "Max 5 MB" };

  const send = (k: string) => {
    const body = new FormData();
    body.append("file", file);
    body.append("kind", k);
    return adminApiCall<{ url: string }>("/v1/admin/uploads", { method: "POST", body });
  };

  try {
    let res: { url: string };
    try {
      res = await send(kind);
    } catch (err) {
      // Older servers don't know `kind: avatar` yet.
      if (kind === "avatar" && isApiError(err) && err.status === 400) res = await send("organizerImage");
      else throw err;
    }
    return { ok: true, url: normalizeUploadUrl(res.url) };
  } catch (err) {
    if (isMissingRoute(err)) return { ok: false, code: "missing", message: "Uploads not available" };
    if (isApiError(err) && (err.status === 403 || err.status === 401)) return { ok: false, code: "forbidden", message: err.message };
    if (isApiError(err) && err.status === 413) return { ok: false, code: "size", message: err.message };
    if (isApiError(err) && err.status === 415) return { ok: false, code: "type", message: err.message };
    return { ok: false, code: "error", message: err instanceof Error ? err.message : "Upload failed" };
  }
}

// ── Venue search for organizers (route 128, fallback 121) ────────────────

export async function searchVenuesAction(q: string): Promise<VenueRef[]> {
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return [];
  type Item = { id: string; name: string; city?: string | null; area?: string | null };
  const app = await attempt(() => adminApiCall<{ items: Item[] }>("/v1/venues", { query: { q: query, limit: 8 } }));
  let items: Item[] = [];
  if (app.status === "ok") items = app.data.items ?? [];
  else {
    const pub = await attempt(() => publicApiCall<{ items: Item[] }>("/v1/public/venues", { query: { search: query, limit: 8 } }));
    if (pub.status === "ok") items = pub.data.items ?? [];
  }
  return items.filter((v) => v.id && v.name).slice(0, 8).map((v) => ({ id: v.id, name: v.name, city: v.area ?? v.city ?? null }));
}

// ── Create the partner (route 65) ─────────────────────────────────────────

export type SubmitCode =
  | "conflict"
  | "agreement_version_outdated"
  | "venue_required"
  | "venue_not_allowed"
  | "unknown_upload"
  | "rate_limited"
  | "validation_failed"
  | "consent"
  | "missing"
  | "unauthenticated"
  | "error";

export type SubmitResult =
  | { ok: true; organizerId: string; partnerType: "venue" | "organizer" }
  | (Fail<SubmitCode> & { step?: 2 | 3 | 4; current?: string | null });

const nul = (v: string) => (v.trim() ? v.trim() : null);

/** "@name", "instagram.com/name/" or "https://…/name" → "name". */
function handle(v: string): string | null {
  let s = v.trim();
  if (!s) return null;
  if (/^(https?:\/\/|www\.)|\.(com|net|fr)\//i.test(s)) {
    try {
      const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
      s = u.pathname.split("/").filter(Boolean)[0] ?? "";
    } catch {
      // keep as typed
    }
  }
  s = s.replace(/^@+/, "").trim();
  return s ? s.slice(0, 100) : null;
}

function website(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

const img = (v: string) => (v.trim() ? normalizeUploadUrl(v.trim()) : null);

export async function submitOnboardingAction(input: { state: WizardState; draftId: string | null; idempotencyKey: string; consent: boolean; agreementVersion?: string | null }): Promise<SubmitResult> {
  const { userId } = await auth();
  if (!userId) return { ok: false, code: "unauthenticated", message: "Not signed in" };
  if (!input.consent) return { ok: false, code: "consent", message: "Consent required" };

  const s = restoreState(input.state, defaultState("fr"));
  if (!s.displayName.trim()) return { ok: false, code: "validation_failed", message: "Name required", step: 2 };
  if (!s.name.trim() || !isEmail(s.email) || !isWebsite(s.website)) return { ok: false, code: "validation_failed", message: "Page incomplete", step: 3 };
  const isVenue = s.kind === "venue";
  if (isVenue && (!s.venueType || !s.city.trim() || !s.address.trim())) return { ok: false, code: "validation_failed", message: "Venue incomplete", step: 4 };
  if (!isVenue && !s.homeCity.trim()) return { ok: false, code: "validation_failed", message: "City required", step: 4 };

  const platform = await getPlatformBits();
  const agreementVersion = input.agreementVersion ?? platform.partnerAgreementVersion ?? "1.0";
  const privacyVersion = platform.privacyVersion ?? "1.0";
  const amenities = s.amenities.filter((a) => a !== "id_required");
  const capacity = /^\d{1,6}$/.test(s.capacity.trim()) ? Number(s.capacity.trim()) : null;
  const perMonth = /^\d{1,3}$/.test(s.eventsPerMonth.trim()) ? Number(s.eventsPerMonth.trim()) : null;

  const body = {
    partnerType: s.kind,
    draftId: input.draftId,
    personal: {
      displayName: s.displayName.trim(),
      occupation: nul(s.occupation),
      phone: nul(s.phone),
      avatarUrl: img(s.avatarUrl),
      language: s.language,
    },
    organizer: {
      name: s.name.trim(),
      tagline: nul(s.tagline),
      about: nul(s.about),
      logoUrl: img(s.logoUrl),
      coverImageUrl: img(s.coverUrl),
      email: s.email.trim(),
      phone: nul(s.publicPhone),
      websiteUrl: website(s.website),
      instagramHandle: handle(s.instagram),
      tiktokHandle: handle(s.tiktok),
      facebookHandle: handle(s.facebook),
      city: isVenue ? s.city.trim() : s.homeCity.trim(),
      countryCode: isVenue ? nul(s.countryCode) : null,
      musicStyleTagIds: s.musicTagIds,
      organizerType: isVenue ? null : s.organizerType,
      eventsPerMonth: isVenue ? null : perMonth,
      preferredVenueIds: isVenue ? [] : s.preferredVenues.map((v) => v.id),
      customPolicies: [],
    },
    venue: isVenue
      ? {
          name: s.name.trim(),
          venueType: s.venueType,
          capacity,
          priceLevel: s.priceLevel,
          description: nul(s.about),
          addressLine1: nul(s.address),
          postalCode: nul(s.postalCode),
          city: s.city.trim(),
          region: nul(s.region),
          countryCode: nul(s.countryCode),
          lat: s.lat,
          lng: s.lng,
          googlePlaceId: nul(s.googlePlaceId),
          openingHours: s.hours.flatMap((h, day) => (h.on ? [{ day, opens: h.opens, closes: h.closes }] : [])),
          minAge: s.minAge === "all" ? null : Number(s.minAge),
          idRequired: s.amenities.includes("id_required"),
          dressCode: s.dressCode === "none" ? null : s.dressCode,
          amenities,
          houseRules: s.houseRules.map((r) => r.trim()).filter(Boolean).slice(0, 10),
          musicStyleTagIds: s.musicTagIds,
          freeAccess: false,
          freeForLadies: false,
        }
      : null,
    galleryImageUrls: s.gallery.map((u) => normalizeUploadUrl(u)).slice(0, 12),
    consents: { partnerAgreementVersion: agreementVersion, privacyVersion, accepted: true },
  };

  type Res = { organizerId: string; venueId?: string | null; partnerType?: "venue" | "organizer" };
  let res: Res;
  try {
    res = await adminApiCall<Res>("/v1/admin/me/onboarding", { method: "POST", body, headers: { "Idempotency-Key": input.idempotencyKey } });
  } catch (err) {
    if (isMissingRoute(err)) return { ok: false, code: "missing", message: "Onboarding not available" };
    if (!isApiError(err)) return { ok: false, code: "error", message: err instanceof Error ? err.message : "Failed" };
    const details = (err.details ?? null) as { current?: string } | null;
    switch (err.code) {
      case "agreement_version_outdated":
        return { ok: false, code: "agreement_version_outdated", message: err.message, current: details?.current ?? null };
      case "venue_required":
      case "venue_not_allowed":
        return { ok: false, code: err.code, message: err.message, step: 4 };
      case "unknown_upload":
        return { ok: false, code: "unknown_upload", message: err.message, step: 3 };
      case "rate_limited":
        return { ok: false, code: "rate_limited", message: err.message };
      case "validation_failed":
        return { ok: false, code: "validation_failed", message: err.message };
    }
    if (err.status === 409) return { ok: false, code: "conflict", message: err.message, step: 3 };
    if (err.status === 429) return { ok: false, code: "rate_limited", message: err.message };
    return { ok: false, code: "error", message: err.message };
  }

  // Older route 65 drops addressLine1 / region / postalCode: patch the venue (route 84).
  if (isVenue && !res.partnerType && res.venueId && (s.address.trim() || s.region.trim() || s.postalCode.trim())) {
    await attempt(() =>
      adminApiCall(`/v1/admin/venues/${encodeURIComponent(res.venueId!)}`, {
        method: "PATCH",
        headers: { "X-Organizer-Id": res.organizerId },
        body: { addressLine1: nul(s.address), region: nul(s.region), postalCode: nul(s.postalCode) },
      }),
    );
  }

  // Open the workspace on the new partner (same cookie as the account switcher).
  if (/^[\w-]{1,64}$/.test(res.organizerId)) {
    (await cookies()).set(ACTIVE_ORG_COOKIE, res.organizerId, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
  }
  revalidatePath("/workspace", "layout");
  return { ok: true, organizerId: res.organizerId, partnerType: res.partnerType ?? s.kind };
}
