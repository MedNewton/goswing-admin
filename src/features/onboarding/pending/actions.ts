"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall, isApiError, isMissingRoute } from "@/lib/api/client";
import { getLocale } from "@/i18n/server";

export type InviteRole = "admin" | "door" | "music" | "social";
export type InviteResult = { ok: true } | { ok: false; code: "bad_email" | "already_member" | "invitation_exists" | "rate_limited" | "forbidden" | "missing" | "error"; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PERM: Record<Exclude<InviteRole, "admin">, "entry" | "music" | "social"> = { door: "entry", music: "music", social: "social" };

/** Route 242 (allowed before verification): the newTeam roles map to admin, or member + one permission. */
export async function inviteTeammateAction(input: { email: string; role: InviteRole }): Promise<InviteResult> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) return { ok: false, code: "bad_email", message: "Invalid email" };
  const role = input.role in PERM || input.role === "admin" ? input.role : "door";
  const body =
    role === "admin"
      ? { email, phone: null, role: "admin", permissions: [], locale: await getLocale() }
      : { email, phone: null, role: "member", permissions: [PERM[role]], eventAccess: "all", locale: await getLocale() };
  try {
    await adminApiCall("/v1/admin/team/invitations", { method: "POST", body });
  } catch (err) {
    if (isMissingRoute(err)) return { ok: false, code: "missing", message: "Not available" };
    if (isApiError(err)) {
      if (err.code === "already_member") return { ok: false, code: "already_member", message: err.message };
      if (err.code === "invitation_exists") return { ok: false, code: "invitation_exists", message: err.message };
      if (err.status === 429) return { ok: false, code: "rate_limited", message: err.message };
      if (err.status === 403) return { ok: false, code: "forbidden", message: err.message };
      if (err.code === "validation_failed") return { ok: false, code: "bad_email", message: err.message };
      return { ok: false, code: "error", message: err.message };
    }
    return { ok: false, code: "error", message: "Failed" };
  }
  revalidatePath("/workspace/team");
  revalidatePath("/workspace");
  return { ok: true };
}
