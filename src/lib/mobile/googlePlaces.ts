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

const photoUris = new Map<string, { at: number; uri: string }>();
const PHOTO_URI_TTL_MS = 30 * 60 * 1000;

/**
 * Google's own URL for a photo name returned by lookupPlace ("places/…/photos/…").
 * The URL carries no API key, so the app can load the image straight from Google
 * instead of streaming the bytes through our server. Null when Google has no photo.
 */
export async function fetchPhotoUri(name: string, maxWidth: number): Promise<string | null> {
  const key = placesKey();
  if (!key) throw new PlacesUnavailableError("Google Places key is not configured.");
  if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) {
    throw new Error("Invalid photo name.");
  }
  const width = Math.min(Math.max(Math.round(maxWidth), 64), 1600);
  const cacheKey = `${name}|${width}`;
  const hit = photoUris.get(cacheKey);
  if (hit && Date.now() - hit.at < PHOTO_URI_TTL_MS) return hit.uri;
  const res = await fetch(`${PLACES_URL}/${name}/media?maxWidthPx=${width}&skipHttpRedirect=true&key=${encodeURIComponent(key)}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const uri = ((await res.json().catch(() => null)) as { photoUri?: unknown } | null)?.photoUri;
  if (typeof uri !== "string" || !uri.startsWith("https://")) return null;
  if (photoUris.size > 2000) photoUris.clear();
  photoUris.set(cacheKey, { at: Date.now(), uri });
  return uri;
}

// ---------------------------------------------------------------------------
// Nearby places for the map (bars, clubs, restaurants, cafés, concert halls)
// ---------------------------------------------------------------------------

export type NearbyKind = "club" | "bar" | "pub" | "restaurant" | "cafe" | "concert_hall";

export type GoogleNearbyPlace = {
  placeId: string;
  name: string;
  kind: NearbyKind;
  location: { lat: number; lng: number };
  address: string | null;
  /** Only with `details` (Discover): rating, open status, price and a photo. */
  rating?: number | null;
  ratingCount?: number | null;
  openNow?: boolean | null;
  priceLevel?: number | null;
  photo?: { name: string; attribution: string | null } | null;
};

/**
 * One Nearby Search per group (max 20 results each), so a dense area still
 * returns clubs and bars instead of 20 restaurants. Pro field mask only:
 * ratings and hours are fetched by lookupPlace when a place is opened.
 */
const NEARBY_GROUPS: ReadonlyArray<ReadonlyArray<string>> = [
  ["night_club"],
  ["bar", "pub", "wine_bar"],
  ["restaurant"],
  ["cafe", "coffee_shop"],
  ["concert_hall"],
];

const NEARBY_MASK = "places.id,places.displayName,places.location,places.types,places.primaryType,places.shortFormattedAddress";
/** Discover lists need ratings, open status, price and a cover photo (Enterprise fields). */
const NEARBY_DETAILS_MASK = [
  NEARBY_MASK,
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.currentOpeningHours.openNow",
  "places.photos",
].join(",");

/** Our category for a Google place, from its types; null = not a place we show. */
function nearbyKind(types: ReadonlyArray<string>): NearbyKind | null {
  const has = (t: string) => types.includes(t);
  if (has("night_club")) return "club";
  if (has("pub")) return "pub";
  if (has("bar") || has("wine_bar") || has("cocktail_bar")) return "bar";
  if (has("concert_hall")) return "concert_hall";
  if (has("cafe") || has("coffee_shop")) return "cafe";
  if (types.some((t) => t === "restaurant" || t.endsWith("_restaurant"))) return "restaurant";
  return null;
}

const nearbyCache = new Map<string, { at: number; value: GoogleNearbyPlace[] }>();

export async function nearbyPlaces(input: {
  lat: number;
  lng: number;
  radiusM: number;
  lang: string;
  /** Discover: extra fields, ranked by popularity instead of distance. */
  details?: boolean;
}): Promise<GoogleNearbyPlace[]> {
  const key = placesKey();
  if (!key) throw new PlacesUnavailableError("Google Places key is not configured.");
  const radius = Math.round(Math.min(Math.max(input.radiusM, 300), 5000) / 100) * 100;
  // ~1 km tiles, so small pans reuse the same answer.
  const details = input.details === true;
  const cacheKey = [input.lat.toFixed(2), input.lng.toFixed(2), radius, input.lang, details ? "d" : "p"].join("|");
  const hit = nearbyCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const center = { latitude: input.lat, longitude: input.lng };
  const results = await Promise.all(
    NEARBY_GROUPS.map(async (includedTypes) => {
      const res = await fetch(`${PLACES_URL}/places:searchNearby`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": details ? NEARBY_DETAILS_MASK : NEARBY_MASK },
        body: JSON.stringify({
          includedTypes,
          maxResultCount: 20,
          rankPreference: details ? "POPULARITY" : "DISTANCE",
          languageCode: input.lang,
          locationRestriction: { circle: { center, radius } },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        console.error("[mobile/places] Google nearby search failed", includedTypes, res.status, await res.text().catch(() => ""));
        throw new PlacesUnavailableError(`Google Places returned ${res.status}.`);
      }
      const data = (await res.json()) as {
        places?: {
          id: string;
          displayName?: { text?: string };
          location?: { latitude: number; longitude: number };
          types?: string[];
          shortFormattedAddress?: string;
          rating?: number;
          userRatingCount?: number;
          priceLevel?: string;
          currentOpeningHours?: { openNow?: boolean };
          photos?: { name: string; authorAttributions?: { displayName?: string }[] }[];
        }[];
      };
      return data.places ?? [];
    }),
  );

  const seen = new Set<string>();
  const out: GoogleNearbyPlace[] = [];
  for (const p of results.flat()) {
    if (seen.has(p.id) || !p.location || !p.displayName?.text) continue;
    const kind = nearbyKind(p.types ?? []);
    if (!kind) continue;
    seen.add(p.id);
    out.push({
      placeId: p.id,
      name: p.displayName.text,
      kind,
      location: { lat: p.location.latitude, lng: p.location.longitude },
      address: p.shortFormattedAddress ?? null,
      ...(details
        ? {
            rating: p.rating ?? null,
            ratingCount: p.userRatingCount ?? null,
            openNow: p.currentOpeningHours?.openNow ?? null,
            priceLevel: p.priceLevel ? (PRICE[p.priceLevel] ?? null) : null,
            photo: p.photos?.[0] ? { name: p.photos[0].name, attribution: p.photos[0].authorAttributions?.[0]?.displayName ?? null } : null,
          }
        : {}),
    });
  }
  if (nearbyCache.size > 2000) nearbyCache.clear();
  nearbyCache.set(cacheKey, { at: Date.now(), value: out });
  return out;
}
