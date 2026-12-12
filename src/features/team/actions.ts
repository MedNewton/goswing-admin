"use server";

import { auth, reverificationError } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { adminApiCall, attempt } from "@/lib/api/client";
import { inviteByEmail, revokeInvitation } from "@/lib/team/invitations";
import type { OrganizerRole } from "@/types/database";
import { canManageTeam, getWorkspace, type MemberRole, type Permission } from "@/workspace/context";
import { loadActivity } from "./data";
import { fail, toResult } from "./result";
import { PERMISSIONS, type ActionResult, type ActivityPage, type EventAccess } from "./types";

const TEAM_PATH = "/workspace/team";
const ID = /^[\w-]{1,64}$/;

async function guard(): Promise<ReturnType<typeof fail> | null> {
  const ws = await getWorkspace();
  if (!ws?.partner) return fail("unauthenticated");
  if (!canManageTeam(ws)) return fail("forbidden_permission");
  return null;
}

function cleanPermissions(p: Permission[]): Permission[] {
  return PERMISSIONS.filter((x) => p.includes(x));
}

/** Old single role for servers that still speak the legacy body (§ F.6). */
function legacyRole(role: MemberRole, permissions: Permission[]): OrganizerRole | null {
  if (role !== "member") return "admin";
  if (permissions.length !== 1) return null;
  if (permissions[0] === "music") return "dj";
  if (permissions[0] === "entry") return "entrance_manager";
  return null;
}

function cleanEventAccess(v: EventAccess): EventAccess | null {
  if (v === "all") return "all";
  if (!Array.isArray(v) || v.length === 0 || v.length > 200 || !v.every((id) => ID.test(id))) return null;
  return v;
}

// ── Members ─────────────────────────────────────────────────────────────────

/** Route 112: permissions, role (admin/member) and event access of a member. */
export async function updateMemberAction(
  memberId: string,
  input: { role: "admin" | "member"; permissions: Permission[]; eventAccess?: EventAccess },
  legacy: boolean,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!ID.test(memberId) || (input.role !== "admin" && input.role !== "member")) return fail("validation_failed");
  const permissions = cleanPermissions(input.permissions);

  let body: Record<string, unknown>;
  if (legacy) {
    const role = legacyRole(input.role, permissions);
    if (!role) return fail("legacy_one_permission");
    body = { role };
  } else {
    body = { role: input.role, permissions };
    if (input.eventAccess !== undefined && input.role === "member") {
      const ea = cleanEventAccess(input.eventAccess);
      if (!ea) return fail("validation_failed");
      body.eventAccess = ea;
    }
  }
  const r = await attempt(() => adminApiCall(`/v1/admin/team/${memberId}`, { method: "PATCH", body }));
  if (r.status === "ok") revalidatePath(TEAM_PATH);
  return toResult(r);
}

/** Route 113. */
export async function removeMemberAction(memberId: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!ID.test(memberId)) return fail("validation_failed");
  const r = await attempt(() => adminApiCall(`/v1/admin/team/${memberId}`, { method: "DELETE" }));
  if (r.status === "ok") revalidatePath(TEAM_PATH);
  return toResult(r);
}

// ── Invitations ─────────────────────────────────────────────────────────────

const emailSchema = z.string().trim().toLowerCase().email().max(254);

function parseRecipient(raw: string): { email: string } | { phone: string } | null {
  const v = raw.trim();
  const e = emailSchema.safeParse(v);
  if (e.success) return { email: e.data };
  const phone = v.replace(/[\s.\-()]/g, "").replace(/^00/, "+");
  if (/^\+[1-9]\d{6,14}$/.test(phone)) return { phone };
  return null;
}

async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export type InviteInput = { recipient: string; role: "admin" | "member"; permissions: Permission[]; eventAccess: EventAccess; locale: "fr" | "en" };

/**
 * Route 242. While it is not deployed, email invitations go through the
 * Clerk-invitation flow in use today (one permission, all events, email only).
 */
export async function sendInvitationAction(input: InviteInput): Promise<ActionResult<{ status: "invited" | "added" }>> {
  const denied = await guard();
  if (denied) return denied;
  const recipient = parseRecipient(input.recipient);
  if (!recipient) return fail("invalid_recipient");
  if (input.role !== "admin" && input.role !== "member") return fail("validation_failed");
  const permissions = cleanPermissions(input.permissions);
  if (input.role === "member" && permissions.length === 0) return fail("permission_required");
  const eventAccess = input.role === "admin" ? "all" : cleanEventAccess(input.eventAccess);
  if (!eventAccess) return fail("event_required");

  const r = await attempt(() =>
    adminApiCall("/v1/admin/team/invitations", {
      method: "POST",
      body: { ...recipient, role: input.role, permissions, eventAccess, locale: input.locale === "en" ? "en" : "fr" },
    }),
  );
  if (r.status !== "missing") {
    if (r.status === "ok") revalidatePath(TEAM_PATH);
    return toResult(r, () => ({ status: "invited" as const }));
  }

  // Fallback: Clerk invitations (src/lib/team/invitations.ts).
  if (!("email" in recipient)) return fail("phone_unavailable");
  if (eventAccess !== "all") return fail("legacy_event_access");
  const role = legacyRole(input.role, permissions);
  if (!role) return fail("legacy_one_permission");
  try {
    const res = await inviteByEmail(recipient.email, role, await appOrigin());
    revalidatePath(TEAM_PATH);
    if (res.status === "already_member") return fail("already_member");
    return { ok: true, data: { status: res.status } };
  } catch (err) {
    console.error("[team] invite fallback failed:", err instanceof Error ? err.message : err);
    return fail("unknown", err instanceof Error ? err.message : "");
  }
}

/** Route 244 (only for invitations created through route 242). */
export async function resendInvitationAction(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!ID.test(id)) return fail("validation_failed");
  const r = await attempt(() => adminApiCall(`/v1/admin/team/invitations/${id}/resend`, { method: "POST" }));
  if (r.status === "ok") revalidatePath(TEAM_PATH);
  return toResult(r);
}

/** Route 245, or the Clerk invitation for the fallback flow. */
export async function revokeInvitationAction(id: string, source: "api" | "clerk"): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  if (!ID.test(id)) return fail("validation_failed");
  if (source === "clerk") {
    try {
      await revokeInvitation(id);
      revalidatePath(TEAM_PATH);
      return { ok: true, data: null };
    } catch (err) {
      return fail("unknown", err instanceof Error ? err.message : "");
    }
  }
  const r = await attempt(() => adminApiCall(`/v1/admin/team/invitations/${id}`, { method: "DELETE" }));
  if (r.status === "ok") revalidatePath(TEAM_PATH);
  return toResult(r);
}

// ── Ownership, activity ─────────────────────────────────────────────────────

/**
 * Route 250, owner only. The backend wants a sign-in check from the last 10 minutes (`fva`), so a
 * stale session gets Clerk's "strict" reverification first: the client wraps this in `useReverification`.
 */
export async function transferOwnershipAction(memberId: string, confirmName: string): Promise<ActionResult | ReturnType<typeof reverificationError>> {
  const ws = await getWorkspace();
  if (!ws?.partner) return fail("unauthenticated");
  if (ws.role !== "owner") return fail("forbidden_permission");
  if (!ID.test(memberId)) return fail("validation_failed");
  if (confirmName.trim().toLowerCase() !== ws.partner.name.trim().toLowerCase()) return fail("confirm_name");
  const { has } = await auth();
  if (!has({ reverification: "strict" })) return reverificationError("strict");
  const r = await attempt(() => adminApiCall("/v1/admin/team/transfer-ownership", { method: "POST", body: { memberId, confirmName: confirmName.trim() } }));
  if (r.status === "ok") {
    revalidatePath(TEAM_PATH);
    revalidatePath("/workspace", "layout");
  }
  return toResult(r);
}

/** Next page of route 252. */
export async function loadMoreActivityAction(cursor: string): Promise<ActionResult<ActivityPage>> {
  const denied = await guard();
  if (denied) return denied;
  if (!cursor || cursor.length > 512) return fail("validation_failed");
  return toResult(await loadActivity(cursor), (d) => d);
}

/** Route 215, kind `activity` (§ F.5). The file arrives by notification and email. */
export async function exportActivityAction(): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;
  const r = await attempt(() => adminApiCall("/v1/admin/exports", { method: "POST", body: { kind: "activity", format: "csv" } }));
  return toResult(r);
}
