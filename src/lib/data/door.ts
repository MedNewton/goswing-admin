// Phase 4 § L.9: door guest list (route 185).

import { adminApiCall } from "@/lib/api/client";
import type { ApiCursorPage, ApiGuest } from "@/lib/api/types";
import { mapGuest } from "@/lib/mappers/door";
import type { Guest } from "@/types";

export type GuestStatusFilter = "all" | "checked_in" | "not_checked_in" | "unpaid";

export type GuestPage = {
  guests: Guest[];
  nextCursor: string | null;
  hasMore: boolean;
};

export async function getGuests(
  eventId: string,
  opts: { q?: string; status?: GuestStatusFilter; cursor?: string | null; limit?: number } = {},
): Promise<GuestPage> {
  const page = await adminApiCall<ApiCursorPage<ApiGuest>>(
    `/v1/admin/events/${eventId}/guests`,
    {
      query: {
        q: opts.q?.trim() ? opts.q.trim() : undefined,
        status: opts.status && opts.status !== "all" ? opts.status : undefined,
        cursor: opts.cursor ?? undefined,
        limit: opts.limit ?? 50,
      },
    },
  );
  const items = Array.isArray(page.items) ? page.items : [];
  const nextCursor = page.nextCursor ?? null;
  return {
    guests: items.map(mapGuest),
    nextCursor,
    hasMore: page.hasMore ?? nextCursor !== null,
  };
}
