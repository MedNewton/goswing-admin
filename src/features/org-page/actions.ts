"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall } from "@/lib/api/client";
import { fail, invalid, ok, type Result } from "@/features/venues/result";
import type { AdminOrganizer } from "./types";

/** Fields the page edit form sends (PATCH semantics: absent = unchanged). */
export type OrganizerPatch = Partial<
  Pick<
    AdminOrganizer,
    | "name" | "tagline" | "about" | "logoUrl" | "coverImageUrl" | "city" | "countryCode" | "otherCities" | "email" | "phone" | "websiteUrl"
    | "instagramHandle" | "tiktokHandle" | "facebookHandle" | "snapchatHandle" | "youtubeHandle" | "twitterHandle" | "soundcloudHandle"
    | "organizerType" | "audienceMinAge" | "establishedYear" | "defaultRefundPolicy" | "customPolicies"
  >
>;

/** Fields only a Phase 5 server knows (§ I.9). */
const NEW_FIELDS = ["otherCities", "soundcloudHandle", "organizerType", "audienceMinAge", "defaultRefundPolicy"] as const;

function refresh() {
  revalidatePath("/workspace/page");
  revalidatePath("/workspace/page/edit");
}

function check(p: OrganizerPatch): boolean {
  if (p.name !== undefined && (!p.name.trim() || p.name.length > 120)) return false;
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return false;
  if (p.otherCities && (p.otherCities.length > 10 || p.otherCities.some((c) => !c.trim() || c.length > 60))) return false;
  if (p.establishedYear != null && (p.establishedYear < 1900 || p.establishedYear > new Date().getFullYear())) return false;
  if (p.customPolicies && (p.customPolicies.length > 20 || p.customPolicies.some((r) => !r.title.trim()))) return false;
  if (p.defaultRefundPolicy?.kind === "custom" && !p.defaultRefundPolicy.details?.trim()) return false;
  return true;
}

/**
 * EXT route 67. `legacy`: the server does not send the § I.9 fields yet, so
 * they are not sent either; the refund rule goes in the old `refundPolicy` string.
 */
export async function updateOrganizer(patch: OrganizerPatch, legacy: boolean): Promise<Result> {
  if (!check(patch)) return invalid();
  const body: Record<string, unknown> = { ...patch };
  if (typeof body.websiteUrl === "string" && body.websiteUrl && !/^https?:\/\//i.test(body.websiteUrl)) body.websiteUrl = `https://${body.websiteUrl}`;
  for (const k of ["instagramHandle", "tiktokHandle", "facebookHandle", "snapchatHandle", "youtubeHandle", "twitterHandle", "soundcloudHandle"]) {
    const val = body[k];
    if (typeof val === "string") body[k] = val.replace(/^@/, "").trim() || null;
  }
  if (legacy) {
    if (patch.defaultRefundPolicy) body.refundPolicy = (patch.defaultRefundPolicy.details ?? "").trim() || null;
    for (const k of NEW_FIELDS) delete body[k];
  }
  if (Object.keys(body).length === 0) return ok();
  try {
    await adminApiCall("/v1/admin/organizer", { method: "PATCH", body });
    refresh();
    return ok();
  } catch (e) {
    return fail(e);
  }
}

/** Route 72. */
export async function setOrganizerTags(tagIds: string[]): Promise<Result> {
  if (tagIds.length > 40 || tagIds.some((id) => !/^[\w-]{1,64}$/.test(id))) return invalid();
  try {
    await adminApiCall("/v1/admin/organizer/tags", { method: "PUT", body: { tagIds } });
    refresh();
    return ok();
  } catch (e) {
    return fail(e);
  }
}

/** Route 293 (owner). */
export async function deactivateOrganizer(confirmName: string): Promise<Result> {
  if (!confirmName.trim()) return invalid();
  try {
    await adminApiCall("/v1/admin/organizer/deactivate", { method: "POST", body: { confirmName } });
    refresh();
    return ok();
  } catch (e) {
    return fail(e);
  }
}

/** Route 294 (owner). */
export async function reactivateOrganizer(): Promise<Result> {
  try {
    await adminApiCall("/v1/admin/organizer/reactivate", { method: "POST", body: {} });
    refresh();
    return ok();
  } catch (e) {
    return fail(e);
  }
}
