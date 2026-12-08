import "server-only";

import type { User } from "@clerk/nextjs/server";
import { adminApiCall, attempt, attemptOr, publicApiCall } from "@/lib/api/client";

/** Route 64 response (phase 3 + phase 5 § D.5 additions; every new field optional). */
export type RawOnboarding = {
  personal?: {
    displayName?: string | null;
    phone?: string | null;
    avatarUrl?: string | null;
    occupation?: string | null;
    language?: "fr" | "en" | null;
  } | null;
  organizer?: {
    id: string;
    name: string;
    tagline?: string | null;
    about?: string | null;
    city?: string | null;
    countryCode?: string | null;
    email?: string | null;
    phone?: string | null;
    websiteUrl?: string | null;
    instagramHandle?: string | null;
    facebookHandle?: string | null;
    tiktokHandle?: string | null;
    logoUrl?: string | null;
    coverImageUrl?: string | null;
  } | null;
  venue?: {
    id: string;
    name: string;
    venueType?: string | null;
    description?: string | null;
    addressLine1?: string | null;
    city?: string | null;
    region?: string | null;
    countryCode?: string | null;
    postalCode?: string | null;
    capacity?: number | null;
    lat?: number | null;
    lng?: number | null;
  } | null;
  draft?: {
    draftId: string;
    partnerType?: "venue" | "organizer" | null;
    step?: number | null;
    data?: unknown;
    updatedAt?: string | null;
  } | null;
};

export type MusicTag = { id: string; label: string };

/** Route 61: idempotent. Creates the user's profile (and, on older servers, a stub organizer). */
export async function provisionUser(user: User | null) {
  const email = user?.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ?? null;
  await attempt(() =>
    adminApiCall("/v1/admin/me/provision", {
      method: "POST",
      body: { email, firstName: user?.firstName ?? null, lastName: user?.lastName ?? null, imageUrl: user?.imageUrl ?? null },
    }),
  );
}

/** Route 64: prefill + saved draft. Null when the call fails. */
export async function loadOnboarding(): Promise<RawOnboarding | null> {
  const r = await attempt(() => adminApiCall<RawOnboarding>("/v1/admin/me/onboarding"));
  return r.status === "ok" ? r.data : null;
}

/** Music styles for the genre chips: route 73, else the public route 127. */
export async function loadMusicTags(): Promise<MusicTag[]> {
  type Items = { items: { id: string; label: string }[] };
  const admin = await attempt(() => adminApiCall<Items>("/v1/admin/tags", { query: { type: "music_style" } }));
  const items = admin.status === "ok" ? admin.data.items : (await attemptOr(() => publicApiCall<Items>("/v1/public/tags", { query: { type: "music_style" }, revalidate: 300 }), { items: [] })).items;
  return items.filter((x) => x.id && x.label).map((x) => ({ id: x.id, label: x.label }));
}
