// GET /api/mobile/places/photo?name=places/…/photos/…&w=800
// Streams a Google place photo so the API key never reaches the app.
import { NextResponse, type NextRequest } from "next/server";
import { requireMobileUser } from "@/lib/mobile/guard";
import { fetchPhoto, PlacesUnavailableError } from "@/lib/mobile/googlePlaces";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireMobileUser(120);
  if ("response" in guard) return guard.response;

  const name = req.nextUrl.searchParams.get("name") ?? "";
  const width = Number(req.nextUrl.searchParams.get("w") ?? 800);
  try {
    const upstream = await fetchPhoto(name, Number.isFinite(width) ? width : 800);
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: { code: "not_found", message: "Photo not available." } },
        { status: upstream.status === 404 ? 404 : 502 },
      );
    }
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") ?? "image/jpeg",
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (error) {
    if (error instanceof PlacesUnavailableError) {
      return NextResponse.json({ error: { code: "upstream_unavailable", message: error.message } }, { status: 503 });
    }
    return NextResponse.json({ error: { code: "validation_failed", message: "Invalid photo name." } }, { status: 400 });
  }
}
