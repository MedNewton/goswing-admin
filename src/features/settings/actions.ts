"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { ACTIVE_ORG_COOKIE, adminApiCall, attempt } from "@/lib/api/client";
import { normalizeUploadUrl } from "@/lib/api/uploadUrl";
import { LOCALE_COOKIE } from "@/i18n/define";
import { getWorkspace } from "@/workspace/context";
import { fail, toResult } from "@/features/team/result";
import type { ActionResult } from "@/features/team/types";
import { NOTIF_TYPES, type NotifType } from "./data";

const SETTINGS_PATH = "/workspace/settings";

async function signedIn() {
  const ws = await getWorkspace();
  return ws !== null;
}

// ── Profile (routes 62 / 63, 169) ───────────────────────────────────────────

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(30).regex(/^[+\d\s().-]*$/),
  occupation: z.string().trim().max(100),
});

export async function saveProfileAction(input: { displayName: string; phone: string; occupation: string }): Promise<ActionResult> {
  if (!(await signedIn())) return fail("unauthenticated");
  const p = profileSchema.safeParse(input);
  if (!p.success) return fail("validation_failed", p.error.errors[0]?.path.join(".") ?? "");
  const r = await attempt(() =>
    adminApiCall("/v1/admin/me/profile", {
      method: "PATCH",
      body: { displayName: p.data.displayName, phone: p.data.phone === "" ? null : p.data.phone, occupation: p.data.occupation === "" ? null : p.data.occupation },
    }),
  );
  if (r.status === "ok") revalidatePath("/workspace", "layout");
  return toResult(r);
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** Route 169 (one avatar for the app and the workspace); route 115 `kind: avatar` + 63 as a fallback. */
export async function uploadAvatarAction(form: FormData): Promise<ActionResult<{ avatarUrl: string }>> {
  if (!(await signedIn())) return fail("unauthenticated");
  const file = form.get("file");
  if (!(file instanceof File)) return fail("validation_failed");
  if (!IMAGE_TYPES.includes(file.type)) return fail("file_type");
  if (file.size > 5 * 1024 * 1024) return fail("file_size");

  const direct = new FormData();
  direct.append("file", file);
  const r = await attempt(() => adminApiCall<{ avatarUrl: string }>("/v1/me/avatar", { method: "POST", body: direct }));
  if (r.status === "ok") {
    revalidatePath("/workspace", "layout");
    return { ok: true, data: { avatarUrl: normalizeUploadUrl(r.data.avatarUrl) } };
  }
  if (r.status !== "missing") return toResult(r, () => ({ avatarUrl: "" }));

  const up = new FormData();
  up.append("file", file);
  up.append("kind", "avatar");
  const u = await attempt(() => adminApiCall<{ url: string }>("/v1/admin/uploads", { method: "POST", body: up }));
  if (u.status !== "ok") return toResult(u, () => ({ avatarUrl: "" }));
  const avatarUrl = normalizeUploadUrl(u.data.url);
  const s = await attempt(() => adminApiCall("/v1/admin/me/profile", { method: "PATCH", body: { avatarUrl } }));
  if (s.status === "ok") revalidatePath("/workspace", "layout");
  return toResult(s, () => ({ avatarUrl }));
}

export async function removeAvatarAction(): Promise<ActionResult> {
  if (!(await signedIn())) return fail("unauthenticated");
  let r = await attempt(() => adminApiCall("/v1/me/avatar", { method: "DELETE" }));
  if (r.status === "missing") r = await attempt(() => adminApiCall("/v1/admin/me/profile", { method: "PATCH", body: { avatarUrl: null } }));
  if (r.status === "ok") revalidatePath("/workspace", "layout");
  return toResult(r);
}

/** Route 15 (`/v1/me/settings`, language). The cookie drives the web UI; the API drives emails and push. */
export async function saveLanguageAction(language: "fr" | "en"): Promise<ActionResult> {
  if (language !== "fr" && language !== "en") return fail("validation_failed");
  (await cookies()).set(LOCALE_COOKIE, language, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  if (!(await signedIn())) return { ok: true, data: null };
  const r = await attempt(() => adminApiCall("/v1/me/settings", { method: "PATCH", body: { language } }));
  // The web language is already switched; a server that can't store it yet is not an error.
  if (r.status === "missing") return { ok: true, data: null };
  return toResult(r);
}

// ── Notifications (route 254) ───────────────────────────────────────────────

export async function saveNotificationPrefAction(type: NotifType, channel: "email" | "push", on: boolean): Promise<ActionResult> {
  if (!(await signedIn())) return fail("unauthenticated");
  if (!(NOTIF_TYPES as readonly string[]).includes(type) || (channel !== "email" && channel !== "push")) return fail("validation_failed");
  const r = await attempt(() => adminApiCall("/v1/admin/me/notification-preferences", { method: "PATCH", body: { items: [{ type, [channel]: on === true }] } }));
  return toResult(r);
}

// ── Partner profiles (route 233) ────────────────────────────────────────────

export async function leavePartnerAction(organizerId: string): Promise<ActionResult> {
  const ws = await getWorkspace();
  if (!ws) return fail("unauthenticated");
  if (!/^[\w-]{1,64}$/.test(organizerId)) return fail("validation_failed");
  const m = ws.memberships.find((x) => x.organizerId === organizerId);
  if (m?.role === "owner") return fail("owner_cannot_leave");
  const r = await attempt(() => adminApiCall(`/v1/admin/memberships/${organizerId}`, { method: "DELETE" }));
  if (r.status === "ok") {
    const jar = await cookies();
    if (jar.get(ACTIVE_ORG_COOKIE)?.value === organizerId || ws.partner?.id === organizerId) jar.delete(ACTIVE_ORG_COOKIE);
    revalidatePath("/workspace", "layout");
    revalidatePath(SETTINGS_PATH);
  }
  return toResult(r);
}

// ── Account (routes 171, 13) ────────────────────────────────────────────────

export async function requestDataExportAction(): Promise<ActionResult> {
  if (!(await signedIn())) return fail("unauthenticated");
  return toResult(await attempt(() => adminApiCall("/v1/me/data-export", { method: "POST" })));
}

/** Route 13 (30-day grace period, phase 4 K.4). Sole owners must transfer ownership first. */
export async function deleteAccountAction(confirm: string): Promise<ActionResult> {
  const ws = await getWorkspace();
  if (!ws) return fail("unauthenticated");
  if (confirm.trim().toUpperCase() !== "DELETE" && confirm.trim().toUpperCase() !== "SUPPRIMER") return fail("confirm_word");
  if (ws.memberships.some((m) => m.role === "owner")) return fail("sole_owner");
  return toResult(await attempt(() => adminApiCall("/v1/me/profile/delete", { method: "POST" })));
}
