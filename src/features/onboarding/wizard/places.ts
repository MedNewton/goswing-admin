"use server";

import { auth } from "@clerk/nextjs/server";
import { placesKey } from "@/lib/mobile/googlePlaces";

/**
 * Google Places (New) search for the venue address (step 4). The key stays on
 * the server. `unavailable` = no key or Google refused: the form falls back
 * to typing the address by hand.
 */

export type PlaceSuggestion = { placeId: string; name: string; secondary: string };
export type PlacePick = {
  placeId: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  region: string;
  countryCode: string;
  lat: number | null;
  lng: number | null;
  label: string;
};

const BASE = "https://places.googleapis.com/v1";
const lang = (l: string) => (l === "en" ? "en" : "fr");
const token = (t: string) => (/^[\w-]{8,64}$/.test(t) ? t : undefined);

export async function searchPlacesAction(input: { q: string; lang: string; session: string }): Promise<{ ok: true; items: PlaceSuggestion[] } | { ok: false; code: "unavailable" }> {
  const { userId } = await auth();
  const key = placesKey();
  if (!userId || !key) return { ok: false, code: "unavailable" };
  const q = input.q.trim().slice(0, 120);
  if (q.length < 2) return { ok: true, items: [] };
  try {
    const res = await fetch(`${BASE}/places:autocomplete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({ input: q, languageCode: lang(input.lang), sessionToken: token(input.session) }),
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, code: "unavailable" };
    type Raw = { suggestions?: { placePrediction?: { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[] };
    const data = (await res.json()) as Raw;
    const items = (data.suggestions ?? []).flatMap((s) => {
      const p = s.placePrediction;
      if (!p?.placeId) return [];
      const name = p.structuredFormat?.mainText?.text ?? p.text?.text ?? "";
      return name ? [{ placeId: p.placeId, name, secondary: p.structuredFormat?.secondaryText?.text ?? "" }] : [];
    });
    return { ok: true, items: items.slice(0, 5) };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function placeDetailsAction(input: { placeId: string; lang: string; session: string }): Promise<{ ok: true; place: PlacePick } | { ok: false; code: "unavailable" }> {
  const { userId } = await auth();
  const key = placesKey();
  if (!userId || !key || !/^[\w-]{4,300}$/.test(input.placeId)) return { ok: false, code: "unavailable" };
  try {
    const qs = new URLSearchParams({ languageCode: lang(input.lang) });
    const st = token(input.session);
    if (st) qs.set("sessionToken", st);
    const res = await fetch(`${BASE}/places/${encodeURIComponent(input.placeId)}?${qs.toString()}`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "id,displayName,formattedAddress,addressComponents,location" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, code: "unavailable" };
    type Raw = {
      id: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      addressComponents?: { longText?: string; shortText?: string; types?: string[] }[];
      location?: { latitude?: number; longitude?: number };
    };
    const p = (await res.json()) as Raw;
    const comp = (type: string, short = false) => {
      const c = (p.addressComponents ?? []).find((x) => x.types?.includes(type));
      return (short ? c?.shortText : c?.longText) ?? "";
    };
    const street = [comp("street_number"), comp("route")].filter(Boolean).join(" ");
    const city = comp("locality") || comp("postal_town") || comp("administrative_area_level_2");
    const name = p.displayName?.text ?? "";
    return {
      ok: true,
      place: {
        placeId: p.id,
        name,
        address: street || ((p.formattedAddress ?? "").split(",")[0] ?? "").trim(),
        city,
        postalCode: comp("postal_code"),
        region: comp("administrative_area_level_1"),
        countryCode: comp("country", true).toUpperCase().slice(0, 2),
        lat: typeof p.location?.latitude === "number" ? p.location.latitude : null,
        lng: typeof p.location?.longitude === "number" ? p.location.longitude : null,
        label: [name, city].filter(Boolean).join(", "),
      },
    };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}
