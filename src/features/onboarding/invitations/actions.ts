"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { ACTIVE_ORG_COOKIE, adminApiCall, isApiError, isMissingRoute } from "@/lib/api/client";

export type InviteCode = "mismatch" | "expired" | "revoked" | "not_pending" | "not_found" | "missing" | "unauthenticated" | "error";
export type InviteResult = { ok: true } | { ok: false; code: InviteCode; message: string };

const TOKEN = /^[\w-]{8,200}$/;

function fail(err: unknown): InviteResult {
  if (isMissingRoute(err)) return { ok: false, code: "missing", message: "Not available" };
  if (!isApiError(err)) return { ok: false, code: "error", message: err instanceof Error ? err.message : "Failed" };
  if (err.code === "invitation_recipient_mismatch") return { ok: false, code: "mismatch", message: err.message };
  if (err.code === "invitation_expired") return { ok: false, code: "expired", message: err.message };
  if (err.code === "invitation_revoked") return { ok: false, code: "revoked", message: err.message };
  if (err.code === "invitation_not_pending" || err.status === 409) return { ok: false, code: "not_pending", message: err.message };
  if (err.status === 410) return { ok: false, code: "expired", message: err.message };
  if (err.status === 404) return { ok: false, code: "not_found", message: err.message };
  if (err.status === 401) return { ok: false, code: "unauthenticated", message: err.message };
  return { ok: false, code: "error", message: err.message };
}

/** Route 248: join the team, then open the workspace on that partner. */
export async function acceptInvitationAction(token: string): Promise<InviteResult> {
  const { userId } = await auth();
  if (!userId) return { ok: false, code: "unauthenticated", message: "Not signed in" };
  if (!TOKEN.test(token)) return { ok: false, code: "not_found", message: "Bad token" };
  try {
    const m = await adminApiCall<{ organizerId?: string } | null>(`/v1/me/team-invitations/${encodeURIComponent(token)}/accept`, { method: "POST" });
    const org = m?.organizerId;
    if (org && /^[\w-]{1,64}$/.test(org)) {
      (await cookies()).set(ACTIVE_ORG_COOKIE, org, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
    }
  } catch (err) {
    return fail(err);
  }
  revalidatePath("/workspace", "layout");
  revalidatePath("/onboarding/invitations");
  return { ok: true };
}

/** Route 249. */
export async function declineInvitationAction(token: string): Promise<InviteResult> {
  const { userId } = await auth();
  if (!userId) return { ok: false, code: "unauthenticated", message: "Not signed in" };
  if (!TOKEN.test(token)) return { ok: false, code: "not_found", message: "Bad token" };
  try {
    await adminApiCall(`/v1/me/team-invitations/${encodeURIComponent(token)}/decline`, { method: "POST" });
  } catch (err) {
    return fail(err);
  }
  revalidatePath("/onboarding/invitations");
  revalidatePath(`/invite/${token}`);
  return { ok: true };
}
