// GET /api/mobile/places/photo?name=places/…/photos/…&w=800
// Redirects to Google's own photo URL (no API key in it), so the image bytes
// go from Google to the app without passing through our server.
import { NextResponse, type NextRequest } from "next/server";
import { requireMobileUser } from "@/lib/mobile/guard";
import { fetchPhotoUri, PlacesUnavailableError } from "@/lib/mobile/googlePlaces";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireMobileUser(120);
  if ("response" in guard) return guard.response;

  const name = req.nextUrl.searchParams.get("name") ?? "";
  const width = Number(req.nextUrl.searchParams.get("w") ?? 800);
  try {
    const uri = await fetchPhotoUri(name, Number.isFinite(width) ? width : 800);
    if (!uri) {
      return NextResponse.json({ error: { code: "not_found", message: "Photo not available." } }, { status: 404 });
    }
    return NextResponse.redirect(uri, { status: 302, headers: { "Cache-Control": "private, max-age=1800" } });
  } catch (error) {
    if (error instanceof PlacesUnavailableError) {
      return NextResponse.json({ error: { code: "upstream_unavailable", message: error.message } }, { status: 503 });
    }
    return NextResponse.json({ error: { code: "validation_failed", message: "Invalid photo name." } }, { status: 400 });
  }
}
