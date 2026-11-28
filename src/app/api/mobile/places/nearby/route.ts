// GET /api/mobile/places/nearby?lat=&lng=&radius=&lang=en|fr
// Bars, clubs, pubs, restaurants, cafés and concert halls around a point, for
// the mobile map. 200 { places: GoogleNearbyPlace[] }.
import { NextResponse, type NextRequest } from "next/server";
import { requireMobileUser } from "@/lib/mobile/guard";
import { nearbyPlaces, PlacesUnavailableError } from "@/lib/mobile/googlePlaces";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireMobileUser();
  if ("response" in guard) return guard.response;

  const q = req.nextUrl.searchParams;
  const lat = Number(q.get("lat"));
  const lng = Number(q.get("lng"));
  const radius = Number(q.get("radius") ?? 1500);
  const lang = q.get("lang") === "fr" ? "fr" : "en";
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !Number.isFinite(radius)) {
    return NextResponse.json({ error: { code: "validation_failed", message: "lat and lng are required." } }, { status: 400 });
  }

  try {
    const places = await nearbyPlaces({ lat, lng, radiusM: radius, lang });
    return NextResponse.json({ places }, { headers: { "Cache-Control": "private, max-age=900" } });
  } catch (error) {
    if (error instanceof PlacesUnavailableError) {
      return NextResponse.json({ error: { code: "upstream_unavailable", message: error.message } }, { status: 503 });
    }
    console.error("[mobile/places/nearby]", error);
    return NextResponse.json({ error: { code: "internal_error", message: "Nearby search failed." } }, { status: 500 });
  }
}
