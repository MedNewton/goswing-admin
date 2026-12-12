import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import type { HostingRequest, PartnerVenuesData, PlaceUsed, RequestStatus } from "./types";

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" ? (v as Rec) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const STATUSES: RequestStatus[] = ["pending", "approved", "declined", "withdrawn", "expired"];

function normalizeRequest(raw: unknown): HostingRequest {
  const r = rec(raw);
  const ev = r.event ? rec(r.event) : null;
  const v = rec(r.venue);
  const status = STATUSES.includes(r.status as RequestStatus) ? (r.status as RequestStatus) : "pending";
  return {
    id: str(r.id) ?? "",
    status,
    event: ev && str(ev.id) ? { id: str(ev.id)!, title: str(ev.title) ?? "", status: str(ev.status) } : null,
    startsAt: str(r.startsAt),
    endsAt: str(r.endsAt),
    expectedGuests: num(r.expectedGuests),
    message: str(r.message),
    venue: { id: str(v.id), name: str(v.name) ?? "—", logoUrl: str(v.logoUrl), city: str(v.city), area: str(v.area) },
    createdAt: str(r.createdAt),
    answeredAt: str(r.answeredAt),
    declineReason: str(r.declineReason),
  };
}

/** Route 275, requests this organizer sent. */
export async function loadSentRequests(): Promise<Attempt<HostingRequest[]>> {
  const r = await attempt(() => adminApiCall<{ items?: unknown[] }>("/v1/admin/hosting-requests", { query: { direction: "outgoing" } }));
  if (r.status !== "ok") return r;
  const items = (r.data.items ?? []).map(normalizeRequest).filter((x) => x.id);
  items.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return { status: "ok", data: items };
}

/** Route 280, partner venues and their KPIs. */
export async function loadPartnerVenues(): Promise<Attempt<PartnerVenuesData>> {
  const r = await attempt(() => adminApiCall<{ kpis?: unknown; items?: unknown[] }>("/v1/admin/partner-venues"));
  if (r.status !== "ok") return r;
  const k = rec(r.data.kpis);
  const rate = num(k.approvalRate);
  return {
    status: "ok",
    data: {
      kpis: {
        partnerVenues: num(k.partnerVenues) ?? 0,
        pending: num(k.pending) ?? 0,
        eventsAtPartners: num(k.eventsAtPartners) ?? 0,
        // Accept a ratio (0.86) or a percentage (86).
        approvalRate: rate === null ? null : rate > 1 ? rate / 100 : rate,
      },
      items: (r.data.items ?? [])
        .map((raw) => {
          const it = rec(raw);
          const v = rec(it.venue);
          return {
            venue: {
              id: str(v.id) ?? "",
              name: str(v.name) ?? "—",
              slug: str(v.slug),
              venueType: str(v.venueType),
              area: str(v.area),
              city: str(v.city),
              capacity: num(v.capacity),
              coverImageUrl: str(v.coverImageUrl),
            },
            eventsCount: num(it.eventsCount) ?? 0,
            guestsCount: num(it.guestsCount) ?? 0,
            nextEventAt: str(it.nextEventAt),
            hasPendingRequest: it.hasPendingRequest === true,
          };
        })
        .filter((x) => x.venue.id),
    },
  };
}

/** Route 281, off-platform places (Google Maps) used before. */
export async function loadPlacesUsed(): Promise<Attempt<PlaceUsed[]>> {
  const r = await attempt(() => adminApiCall<{ items?: unknown[] } | unknown[]>("/v1/admin/places-used"));
  if (r.status !== "ok") return r;
  const list = Array.isArray(r.data) ? r.data : (r.data.items ?? []);
  return {
    status: "ok",
    data: list.map((raw) => {
      const p = rec(raw);
      return {
        name: str(p.venueName) ?? "—",
        address: str(p.addressLine1),
        city: str(p.city),
        area: str(p.area),
        eventsCount: num(p.eventsCount) ?? 0,
        lastUsedAt: str(p.lastUsedAt),
      };
    }),
  };
}
