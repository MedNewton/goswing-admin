// Google Places (New) lookups for the mobile app. The API key stays on the
// server; the app gets normalized details and proxied photos.
//
// Key: GOOGLE_PLACES_SERVER_KEY, falling back to NEXT_PUBLIC_GOOGLE_PLACES_API_KEY.
// Lookups use Text Search with an Enterprise field mask (rating, hours, phone,
// website), billed per request: results are cached for 24 h per server instance.

const PLACES_URL = "https://places.googleapis.com/v1";
const CACHE_TTL_MS = 24 * 3600_000;
const MAX_DISTANCE_M = 250;

export type GooglePlaceDetails = {
  placeId: string;
  name: string;
  address: string | null;
  location: { lat: number; lng: number } | null;
  rating: number | null;
  ratingCount: number | null;
  /** 0 (free) … 4 (very expensive), or null. */
  priceLevel: number | null;
  openNow: boolean | null;
  /** Localized lines, Monday first ("Monday: 6:00 PM – 1:00 AM"). */
  weekdayHours: string[];
  /** Machine-readable periods; day 0 = Sunday as Google returns it. */
  periods: { open: { day: number; hour: number; minute: number }; close: { day: number; hour: number; minute: number } | null }[];
  phone: string | null;
  website: string | null;
  googleMapsUri: string | null;
  photos: { name: string; width: number; height: number; attribution: string | null }[];
};

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.currentOpeningHours.openNow",
  "places.regularOpeningHours.weekdayDescriptions",
  "places.regularOpeningHours.periods",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.photos",
].join(",");

const PRICE: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

export function placesKey(): string | null {
  return process.env.GOOGLE_PLACES_SERVER_KEY ?? process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ?? null;
}

const cache = new Map<string, { at: number; value: GooglePlaceDetails | null }>();

function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

type RawPlace = {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  currentOpeningHours?: { openNow?: boolean };
  regularOpeningHours?: {
    weekdayDescriptions?: string[];
    periods?: {
      open: { day: number; hour: number; minute: number };
      close?: { day: number; hour: number; minute: number };
    }[];
  };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  photos?: { name: string; widthPx: number; heightPx: number; authorAttributions?: { displayName?: string }[] }[];
};

function normalize(p: RawPlace): GooglePlaceDetails {
  return {
    placeId: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? null,
    location: p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null,
    rating: p.rating ?? null,
    ratingCount: p.userRatingCount ?? null,
    priceLevel: p.priceLevel ? (PRICE[p.priceLevel] ?? null) : null,
    openNow: p.currentOpeningHours?.openNow ?? null,
    weekdayHours: p.regularOpeningHours?.weekdayDescriptions ?? [],
    periods: (p.regularOpeningHours?.periods ?? []).map((x) => ({ open: x.open, close: x.close ?? null })),
    phone: p.nationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    googleMapsUri: p.googleMapsUri ?? null,
    photos: (p.photos ?? []).slice(0, 6).map((ph) => ({
      name: ph.name,
      width: ph.widthPx,
      height: ph.heightPx,
      attribution: ph.authorAttributions?.[0]?.displayName ?? null,
    })),
  };
}

export class PlacesUnavailableError extends Error {}

/**
 * Finds the Google place matching a venue name near a point. Returns null when
 * nothing matches within MAX_DISTANCE_M (so we never show another venue's data).
 */
export async function lookupPlace(input: {
  name: string;
  lat: number;
  lng: number;
  lang: string;
}): Promise<GooglePlaceDetails | null> {
  const key = placesKey();
  if (!key) throw new PlacesUnavailableError("Google Places key is not configured.");

  const cacheKey = [input.name.trim().toLowerCase(), input.lat.toFixed(4), input.lng.toFixed(4), input.lang].join("|");
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const res = await fetch(`${PLACES_URL}/places:searchText`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK },
    body: JSON.stringify({
      textQuery: input.name,
      languageCode: input.lang,
      maxResultCount: 3,
      locationBias: { circle: { center: { latitude: input.lat, longitude: input.lng }, radius: 500 } },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    console.error("[mobile/places] Google text search failed", res.status, await res.text().catch(() => ""));
    throw new PlacesUnavailableError(`Google Places returned ${res.status}.`);
  }
  const data = (await res.json()) as { places?: RawPlace[] };
  const here = { lat: input.lat, lng: input.lng };
  const match =
    (data.places ?? [])
      .filter((p) => p.location && distanceM(here, { lat: p.location.latitude, lng: p.location.longitude }) <= MAX_DISTANCE_M)
      .map(normalize)[0] ?? null;

  if (cache.size > 2000) cache.clear();
  cache.set(cacheKey, { at: Date.now(), value: match });
  return match;
}

/** Photo bytes for a photo name returned by lookupPlace ("places/…/photos/…"). */
export async function fetchPhoto(name: string, maxWidth: number): Promise<Response> {
  const key = placesKey();
  if (!key) throw new PlacesUnavailableError("Google Places key is not configured.");
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) {
    throw new Error("Invalid photo name.");
  }
  const width = Math.min(Math.max(Math.round(maxWidth), 64), 1600);
  return fetch(`${PLACES_URL}/${name}/media?maxWidthPx=${width}&key=${encodeURIComponent(key)}`, {
    signal: AbortSignal.timeout(10000),
  });
}
