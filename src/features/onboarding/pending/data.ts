import "server-only";

import { cache } from "react";
import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { personName } from "@/workspace/names";

export type TaskStatus = "todo" | "in_progress" | "in_review" | "done";
export type TaskKey = "verification" | "payout" | "team" | "page";

/** Route 231 (setup checklist), with every field optional. */
export type Setup = {
  verification: { status: string | null; submittedAt: string | null } | null;
  tasks: { key: TaskKey; status: TaskStatus; required: boolean }[];
  page: { status: string | null; missing: string[] } | null;
  team: { memberCount: number; pendingInvitationCount: number } | null;
  preview: {
    name: string | null;
    partnerType: "venue" | "organizer" | null;
    venueType: string | null;
    priceLevel: number | null;
    area: string | null;
    city: string | null;
    musicStyles: string[];
    logoUrl: string | null;
    coverImageUrl: string | null;
  } | null;
};

const TASK_KEYS: TaskKey[] = ["verification", "payout", "team", "page"];
const STATUSES: TaskStatus[] = ["todo", "in_progress", "in_review", "done"];

export const loadSetup = cache(async (): Promise<Attempt<Setup>> => {
  type Raw = Partial<{
    verification: { status?: string; submittedAt?: string | null } | null;
    tasks: { key?: string; status?: string; required?: boolean }[];
    page: { status?: string; missing?: string[] } | null;
    team: { memberCount?: number; pendingInvitationCount?: number } | null;
    preview: Partial<NonNullable<Setup["preview"]>> | null;
  }>;
  const r = await attempt(() => adminApiCall<Raw>("/v1/admin/setup"));
  if (r.status !== "ok") return r;
  const d = r.data;
  const p = d.preview;
  return {
    status: "ok",
    data: {
      verification: d.verification ? { status: d.verification.status ?? null, submittedAt: d.verification.submittedAt ?? null } : null,
      tasks: (d.tasks ?? []).flatMap((x) =>
        TASK_KEYS.includes(x.key as TaskKey) && STATUSES.includes(x.status as TaskStatus) ? [{ key: x.key as TaskKey, status: x.status as TaskStatus, required: !!x.required }] : [],
      ),
      page: d.page ? { status: d.page.status ?? null, missing: Array.isArray(d.page.missing) ? d.page.missing : [] } : null,
      team: d.team ? { memberCount: d.team.memberCount ?? 0, pendingInvitationCount: d.team.pendingInvitationCount ?? 0 } : null,
      preview: p
        ? {
            name: p.name ?? null,
            partnerType: p.partnerType === "venue" || p.partnerType === "organizer" ? p.partnerType : null,
            venueType: p.venueType ?? null,
            priceLevel: typeof p.priceLevel === "number" ? p.priceLevel : null,
            area: p.area ?? null,
            city: p.city ?? null,
            musicStyles: Array.isArray(p.musicStyles) ? p.musicStyles.filter((x): x is string => typeof x === "string") : [],
            logoUrl: p.logoUrl ?? null,
            coverImageUrl: p.coverImageUrl ?? null,
          }
        : null,
    },
  };
});

/** Route 109 item (subset). */
export type TeamMember = { memberId: string; displayName: string; email: string | null; phone: string | null; avatarUrl: string | null; role: "owner" | "admin" | "member"; permissions: string[]; isYou: boolean };

export async function loadTeam(): Promise<Attempt<TeamMember[]>> {
  type Raw = { items?: (Partial<Omit<TeamMember, "role">> & { userId?: string | null; role?: string | null; memberRole?: string | null })[] };
  const r = await attempt(() => adminApiCall<Raw>("/v1/admin/team"));
  if (r.status !== "ok") return r;
  return {
    status: "ok",
    data: (r.data.items ?? []).map((m, i) => {
      // Route 109: `memberRole` is the owner / admin / member role; `role` may still hold the legacy value.
      const role = m.memberRole ?? m.role;
      return {
        memberId: m.memberId ?? String(i),
        displayName: personName(m.displayName, m.userId) ?? "",
        email: m.email ?? null,
        phone: m.phone ?? null,
        avatarUrl: m.avatarUrl ?? null,
        role: role === "owner" || role === "admin" ? role : "member",
        permissions: Array.isArray(m.permissions) ? m.permissions : [],
        isYou: !!m.isYou,
      };
    }),
  };
}

/** Route 243 item (subset). */
export type SentInvitation = { id: string; email: string | null; phone: string | null; role: "admin" | "member"; permissions: string[] };

export async function loadSentInvitations(): Promise<Attempt<SentInvitation[]>> {
  type Raw = { items?: (Partial<SentInvitation> & { status?: string })[] };
  const r = await attempt(() => adminApiCall<Raw>("/v1/admin/team/invitations"));
  if (r.status !== "ok") return r;
  return {
    status: "ok",
    data: (r.data.items ?? [])
      .filter((x) => !x.status || x.status === "pending")
      .map((x, i) => ({ id: x.id ?? String(i), email: x.email ?? null, phone: x.phone ?? null, role: x.role === "admin" ? "admin" : "member", permissions: Array.isArray(x.permissions) ? x.permissions : [] })),
  };
}
