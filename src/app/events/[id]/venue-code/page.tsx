import { notFound } from "next/navigation";
import { VenueCodePanel } from "@/components/music/VenueCodePanel";
import { EVENT_SCREEN_ROLES, resolveRoleAccess } from "@/lib/auth/requireAdmin";
import { getEventContext } from "@/lib/data/eventContext";
import { getVenueCode } from "@/lib/data/eventMusic";
import { isApiError } from "@/lib/api/client";
import type { VenueCode } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Full-screen venue code (§ L.8) for a screen or tablet at the venue. No
 * dashboard chrome; the panel refreshes itself when the code rotates.
 */
export default async function VenueCodeDisplayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { denied } = await resolveRoleAccess(EVENT_SCREEN_ROLES.venueCode);
  if (denied) return denied;

  const context = await getEventContext(id);
  if (!context) notFound();

  let venueCode: VenueCode | null = null;
  let error: string | null = null;
  try {
    venueCode = await getVenueCode(id);
  } catch (err) {
    error = isApiError(err) ? err.message : "Failed to load the venue code";
  }

  return (
    <main className="min-h-screen bg-white px-6 py-10">
      <p className="text-center text-lg font-semibold text-gray-900">{context.header.title}</p>
      <VenueCodePanel eventId={id} initial={venueCode} initialError={error} variant="display" canRotate={false} />
    </main>
  );
}
