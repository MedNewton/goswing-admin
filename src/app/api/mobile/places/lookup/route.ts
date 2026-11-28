// GET /api/mobile/places/lookup?name=&lat=&lng=&lang=
// Google details (rating, hours, phone, website, photos) for a venue, matched
// by name within 250 m. 200 { place: GooglePlaceDetails | null }.
import { NextResponse, type NextRequest } from "next/server";
import { requireMobileUser } from "@/lib/mobile/guard";
import { lookupPlace, PlacesUnavailableError } from "@/lib/mobile/googlePlaces";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireMobileUser();
  if ("response" in guard) return guard.response;

  const q = req.nextUrl.searchParams;
  const name = (q.get("name") ?? "").trim();
  const lat = Number(q.get("lat"));
  const lng = Number(q.get("lng"));
  const lang = q.get("lang") === "fr" ? "fr" : "en";
  if (!name || name.length > 120 || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json(
      { error: { code: "validation_failed", message: "name, lat and lng are required." } },
      { status: 400 },
    );
  }

  try {
    const place = await lookupPlace({ name, lat, lng, lang });
    return NextResponse.json({ place }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    if (error instanceof PlacesUnavailableError) {
      return NextResponse.json(
        { error: { code: "upstream_unavailable", message: error.message } },
        { status: 503 },
      );
    }
    console.error("[mobile/places/lookup]", error);
    return NextResponse.json(
      { error: { code: "internal_error", message: "Place lookup failed." } },
      { status: 500 },
    );
  }
}
