import "server-only";

import { adminApiCall, attempt } from "@/lib/api/client";

export type TagOption = { id: string; label: string; type: "party_type" | "music_style" | "extra_service" };
export type OwnVenue = { id: string; name: string; address: string | null; city: string | null; capacity: number | null };
export type StaffCandidate = { memberId: string; displayName: string; avatarUrl: string | null; canEntry: boolean; canMusic: boolean; fromHostingVenue: boolean };

export type FormOptions = {
  tags: TagOption[] | null;
  ownVenues: OwnVenue[] | null;
  staff: StaffCandidate[] | null;
};

const TAG_TYPES = ["party_type", "music_style", "extra_service"] as const;

/** Route 73 (tag catalog). */
async function loadTags(): Promise<TagOption[] | null> {
  const r = await attempt(() => adminApiCall<{ items?: { id: string; label: string; type: string }[] }>("/v1/admin/tags"));
  if (r.status !== "ok") return null;
  return (r.data.items ?? [])
    .filter((t): t is TagOption => (TAG_TYPES as readonly string[]).includes(t.type))
    .map((t) => ({ id: t.id, label: t.label, type: t.type }));
}

/** Route 81 (the venue partner's own venues). */
async function loadOwnVenues(): Promise<OwnVenue[] | null> {
  const r = await attempt(() =>
    adminApiCall<{ items?: { id: string; name: string; addressLine1?: string | null; city?: string | null; capacity?: number | null; isActive?: boolean }[] }>("/v1/admin/venues"),
  );
  if (r.status !== "ok") return null;
  return (r.data.items ?? [])
    .filter((v) => v.isActive !== false)
    .map((v) => ({ id: v.id, name: v.name, address: v.addressLine1 ?? null, city: v.city ?? null, capacity: v.capacity ?? null }));
}

type RawCandidate = { memberId: string; displayName?: string; avatarUrl?: string | null; permissions?: string[]; isAdmin?: boolean; role?: string; fromHostingVenue?: boolean };

/** Route 274, else route 109 (team) mapped from the legacy roles. */
async function loadStaff(eventId: string | null): Promise<StaffCandidate[] | null> {
  const map = (x: RawCandidate): StaffCandidate => {
    const perms = x.permissions ?? [];
    const admin = x.isAdmin === true || x.role === "admin" || x.role === "owner";
    return {
      memberId: x.memberId,
      displayName: x.displayName ?? "",
      avatarUrl: x.avatarUrl ?? null,
      canEntry: admin || perms.includes("entry") || x.role === "entrance_manager",
      canMusic: admin || perms.includes("music") || x.role === "dj",
      fromHostingVenue: x.fromHostingVenue === true,
    };
  };
  const r = await attempt(() => adminApiCall<{ items?: RawCandidate[] }>("/v1/admin/staff-candidates", { query: { eventId: eventId ?? undefined } }));
  if (r.status === "ok") return (r.data.items ?? []).map(map);
  if (r.status !== "missing") return null;
  const team = await attempt(() => adminApiCall<{ items?: RawCandidate[] }>("/v1/admin/team"));
  if (team.status !== "ok") return null;
  return (team.data.items ?? []).map(map).filter((c) => c.canEntry || c.canMusic);
}

export async function loadFormOptions(opts: { partnerType: "venue" | "organizer"; eventId: string | null }): Promise<FormOptions> {
  const [tags, ownVenues, staff] = await Promise.all([loadTags(), opts.partnerType === "venue" ? loadOwnVenues() : Promise.resolve(null), loadStaff(opts.eventId)]);
  return { tags, ownVenues, staff };
}
