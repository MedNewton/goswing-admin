import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { applyAcceptedInvitations, listPendingInvitations } from "@/lib/team/invitations";
import type { MemberRole, Permission, Workspace } from "@/workspace/context";
import { personName } from "@/workspace/names";
import {
  PERMISSIONS,
  type ActivityItem,
  type ActivityPage,
  type EventAccess,
  type PickableEvent,
  type TeamArtist,
  type TeamCounts,
  type TeamData,
  type TeamInvitation,
  type TeamMember,
} from "./types";

// ── Raw shapes (§ F, routes 109, 243, 251, 252) ────────────────────────────

type LegacyRole = "admin" | "dj" | "entrance_manager" | "finance_manager";

type RawMember = {
  memberId: string;
  userId: string;
  displayName?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  role: MemberRole | LegacyRole;
  /** Route 109 (Phase 5): the owner / admin / member role. `role` stays for the old clients. */
  memberRole?: MemberRole | null;
  permissions?: Permission[];
  eventAccess?: EventAccess;
  isYou?: boolean;
  status?: "active" | "suspended";
  lastActiveAt?: string | null;
  joinedAt?: string | null;
};

type RawTeam = { items: RawMember[]; counts?: Partial<TeamCounts> };

type RawInvitation = {
  id: string;
  channel?: "email" | "phone";
  email?: string | null;
  phone?: string | null;
  role?: MemberRole;
  permissions?: Permission[];
  status?: string;
  sentAt?: string | null;
  lastSentAt?: string | null;
  expiresAt?: string | null;
};

type RawArtist = {
  artistId: string;
  name: string;
  avatarUrl?: string | null;
  musicAccess?: boolean;
  events?: { id: string; title: string; startsAt?: string | null }[];
};

type RawActivity = {
  id: string;
  occurredAt: string;
  category?: string;
  action: string;
  actor?: { userId?: string | null; displayName?: string | null } | null;
  count?: number;
  target?: { label?: string | null } | null;
  subject?: { label?: string | null } | null;
  details?: Record<string, unknown> | null;
};

// ── Normalization ───────────────────────────────────────────────────────────

const LEGACY: Record<LegacyRole, { role: MemberRole; permissions: Permission[] }> = {
  admin: { role: "admin", permissions: ["entry", "music", "social"] },
  dj: { role: "member", permissions: ["music"] },
  entrance_manager: { role: "member", permissions: ["entry"] },
  finance_manager: { role: "admin", permissions: [] },
};

function isLegacyRole(r: string): r is LegacyRole {
  return r in LEGACY && r !== "admin";
}

const ROLE_ORDER: Record<MemberRole, number> = { owner: 0, admin: 1, member: 2 };

function normalizeMember(m: RawMember, ws: Workspace, legacy: boolean): TeamMember {
  const isYou = m.isYou ?? m.userId === ws.userId;
  // During the migration, `role` may still hold the old value (§ F.6): map it.
  const direct = m.memberRole && m.memberRole in ROLE_ORDER ? m.memberRole : null;
  const mapped = !direct && isLegacyRole(m.role) ? LEGACY[m.role] : null;
  let role: MemberRole = direct ?? (mapped ? mapped.role : m.role === "owner" || m.role === "member" ? m.role : "admin");
  const permissions: Permission[] = Array.isArray(m.permissions)
    ? m.permissions.filter((p) => PERMISSIONS.includes(p))
    : (mapped ?? LEGACY.admin).permissions;
  // The legacy list has no owner flag: the caller is the owner when route 60 says so.
  if (legacy && isYou && ws.role === "owner") role = "owner";
  return {
    memberId: m.memberId,
    userId: m.userId,
    // No profile name → the API sends the Clerk user id: fall back to email / phone.
    displayName: [personName(m.displayName, m.userId), m.email, m.phone].find((x) => typeof x === "string" && x !== "") ?? "—",
    email: m.email ?? m.phone ?? null,
    avatarUrl: m.avatarUrl ?? null,
    role,
    permissions: role === "owner" ? ["entry", "music", "social"] : permissions,
    eventAccess: role === "member" ? (m.eventAccess ?? "all") : "all",
    isYou,
    status: m.status ?? "active",
    lastActiveAt: m.lastActiveAt ?? null,
    joinedAt: m.joinedAt ?? null,
  };
}

function countOf(members: TeamMember[]): TeamCounts {
  return {
    entry: members.filter((m) => m.permissions.includes("entry")).length,
    music: members.filter((m) => m.permissions.includes("music")).length,
    social: members.filter((m) => m.permissions.includes("social")).length,
    admin: members.filter((m) => m.role !== "member").length,
  };
}

// ── Loaders ─────────────────────────────────────────────────────────────────

/** Members + permission counts (route 109). */
export async function loadTeam(ws: Workspace): Promise<Attempt<TeamData>> {
  const r = await attempt(() => adminApiCall<RawTeam>("/v1/admin/team"));
  if (r.status !== "ok") return r;
  const items = r.data.items ?? [];
  const legacy = items.some((m) => !Array.isArray(m.permissions));
  const members = items
    .map((m) => normalizeMember(m, ws, legacy))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || String(a.joinedAt ?? "").localeCompare(String(b.joinedAt ?? "")));
  const computed = countOf(members);
  const c = r.data.counts;
  const counts: TeamCounts = legacy || !c ? computed : { entry: c.entry ?? computed.entry, music: c.music ?? computed.music, social: c.social ?? computed.social, admin: c.admin ?? computed.admin };
  return { status: "ok", data: { members, counts, legacy } };
}

/**
 * Pending invitations: route 243 when deployed, else the Clerk-invitation flow
 * in use today (which also applies invitations accepted since the last visit).
 */
export async function loadInvitations(): Promise<Attempt<TeamInvitation[]>> {
  const r = await attempt(() => adminApiCall<{ items: RawInvitation[] }>("/v1/admin/team/invitations", { query: { status: "pending" } }));
  if (r.status === "ok") {
    return {
      status: "ok",
      data: (r.data.items ?? [])
        .filter((i) => i.status === undefined || i.status === "pending" || i.status === "expired")
        .map((i) => ({
          id: i.id,
          source: "api" as const,
          recipient: i.email ?? i.phone ?? "—",
          role: i.role === "admin" ? "admin" : "member",
          permissions: (i.permissions ?? []).filter((p) => PERMISSIONS.includes(p)),
          sentAt: i.lastSentAt ?? i.sentAt ?? null,
          expiresAt: i.expiresAt ?? null,
          status: i.status === "expired" ? "expired" : "pending",
        })),
    };
  }
  if (r.status !== "missing") return r;

  try {
    await applyAcceptedInvitations();
  } catch (err) {
    console.error("[team] applying accepted invitations failed:", err instanceof Error ? err.message : err);
  }
  try {
    const list = await listPendingInvitations();
    return {
      status: "ok",
      data: list.map((i) => {
        const mapped = LEGACY[(i.role in LEGACY ? i.role : "dj") as LegacyRole];
        return { id: i.id, source: "clerk" as const, recipient: i.email, role: mapped.role, permissions: mapped.permissions, sentAt: i.createdAt, expiresAt: null, status: "pending" as const };
      }),
    };
  } catch (err) {
    return { status: "error", code: "clerk", message: err instanceof Error ? err.message : String(err) };
  }
}

/** True when route 243 is deployed (else invitations use the Clerk flow). */
export async function invitationsLive(): Promise<boolean> {
  const r = await attempt(() => adminApiCall<unknown>("/v1/admin/team/invitations", { query: { status: "pending" } }));
  return r.status !== "missing";
}

/** Artists with music access (route 251). */
export async function loadArtists(): Promise<Attempt<TeamArtist[]>> {
  const r = await attempt(() => adminApiCall<{ items: RawArtist[] }>("/v1/admin/team/artists"));
  if (r.status !== "ok") return r;
  return {
    status: "ok",
    data: (r.data.items ?? []).map((a) => ({
      artistId: a.artistId,
      name: a.name,
      avatarUrl: a.avatarUrl ?? null,
      musicAccess: a.musicAccess ?? false,
      events: (a.events ?? []).map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt ?? null })),
    })),
  };
}

function normalizeActivity(a: RawActivity): ActivityItem {
  return {
    id: a.id,
    occurredAt: a.occurredAt,
    category: a.category ?? "team",
    action: a.action,
    actorName: personName(a.actor?.displayName, a.actor?.userId),
    count: a.count ?? 1,
    targetLabel: a.target?.label ?? null,
    subjectLabel: a.subject?.label ?? null,
    details: a.details ?? {},
  };
}

/** One page of the activity log (route 252). */
export async function loadActivity(cursor?: string | null): Promise<Attempt<ActivityPage>> {
  const r = await attempt(() =>
    adminApiCall<{ items: RawActivity[]; nextCursor?: string | null; hasMore?: boolean }>("/v1/admin/activity", { query: { limit: 20, cursor: cursor ?? undefined } }),
  );
  if (r.status !== "ok") return r;
  return {
    status: "ok",
    data: { items: (r.data.items ?? []).map(normalizeActivity), nextCursor: r.data.hasMore === false ? null : (r.data.nextCursor ?? null) },
  };
}

/** Upcoming events, for "Only events I pick…" (route 75). */
export async function loadPickableEvents(): Promise<PickableEvent[]> {
  const r = await attempt(() => adminApiCall<{ items: { id: string; title: string; startsAt?: string | null; status?: string }[] }>("/v1/admin/events"));
  if (r.status !== "ok") return [];
  const since = Date.now() - 24 * 3600 * 1000;
  return (r.data.items ?? [])
    .filter((e) => e.status !== "cancelled" && (!e.startsAt || new Date(e.startsAt).getTime() >= since))
    .sort((a, b) => String(a.startsAt ?? "").localeCompare(String(b.startsAt ?? "")))
    .slice(0, 200)
    .map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt ?? null }));
}
