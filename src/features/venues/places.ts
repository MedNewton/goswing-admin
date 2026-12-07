"use server";

import { auth } from "@clerk/nextjs/server";
import { placesKey } from "@/lib/mobile/googlePlaces";
import type { Result } from "./result";

/**
 * Address search for the venue forms, through Google Places (New) on the
 * server: the key never reaches the browser (same key as src/lib/mobile/googlePlaces).
 */

const PLACES_URL = "https://places.googleapis.com/v1";

export type AddressSuggestion = { placeId: string; main: string; secondary: string };
export type PickedAddress = {
  placeId: string;
  formatted: string;
  addressLine1: string | null;
  postalCode: string | null;
  city: string | null;
  area: string | null;
  region: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
};

type Prediction = { placePrediction?: { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } };
type Component = { longText?: string; shortText?: string; types?: string[] };
type Details = { id?: string; formattedAddress?: string; addressComponents?: Component[]; location?: { latitude?: number; longitude?: number } };

async function guard(): Promise<string | { ok: false; code: string; message: string }> {
  const { userId } = await auth();
  if (!userId) return { ok: false, code: "unauthenticated", message: "" };
  const key = placesKey();
  if (!key) return { ok: false, code: "places_unavailable", message: "" };
  return key;
}

export async function searchAddress(input: string, lang: "fr" | "en", sessionToken: string): Promise<Result<AddressSuggestion[]>> {
  const q = input.trim();
  if (q.length < 3 || q.length > 200) return { ok: true, data: [] };
  const key = await guard();
  if (typeof key !== "string") return key;
  try {
    const res = await fetch(`${PLACES_URL}/places:autocomplete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({ input: q, languageCode: lang, sessionToken: sessionToken.slice(0, 64) || undefined }),
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, code: "places_unavailable", message: String(res.status) };
    const body = (await res.json()) as { suggestions?: Prediction[] };
    const data = (body.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is NonNullable<Prediction["placePrediction"]> => !!p?.placeId)
      .slice(0, 5)
      .map((p) => ({
        placeId: p.placeId!,
        main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "",
        secondary: p.structuredFormat?.secondaryText?.text ?? "",
      }));
    return { ok: true, data };
  } catch {
    return { ok: false, code: "places_unavailable", message: "" };
  }
}

export async function getAddress(placeId: string, lang: "fr" | "en", sessionToken: string): Promise<Result<PickedAddress>> {
  if (!/^[\w-]{10,300}$/.test(placeId)) return { ok: false, code: "validation_failed", message: "" };
  const key = await guard();
  if (typeof key !== "string") return key;
  try {
    const qs = new URLSearchParams({ languageCode: lang, ...(sessionToken ? { sessionToken: sessionToken.slice(0, 64) } : {}) });
    const res = await fetch(`${PLACES_URL}/places/${placeId}?${qs.toString()}`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "id,formattedAddress,addressComponents,location" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, code: "places_unavailable", message: String(res.status) };
    const d = (await res.json()) as Details;
    const comp = (type: string, short = false) => {
      const c = (d.addressComponents ?? []).find((x) => x.types?.includes(type));
      return (short ? c?.shortText : c?.longText) ?? null;
    };
    const street = [comp("street_number"), comp("route")].filter(Boolean).join(" ");
    return {
      ok: true,
      data: {
        placeId: d.id ?? placeId,
        formatted: d.formattedAddress ?? "",
        addressLine1: street ? street : comp("premise"),
        postalCode: comp("postal_code"),
        city: comp("locality") ?? comp("postal_town") ?? comp("administrative_area_level_2"),
        area: comp("sublocality_level_1") ?? comp("sublocality") ?? null,
        region: comp("administrative_area_level_1"),
        countryCode: comp("country", true),
        lat: typeof d.location?.latitude === "number" ? d.location.latitude : null,
        lng: typeof d.location?.longitude === "number" ? d.location.longitude : null,
      },
    };
  } catch {
    return { ok: false, code: "places_unavailable", message: "" };
  }
}
