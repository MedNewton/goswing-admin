"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminApiCall } from "@/lib/api/client";
import { ID_RE, run } from "@/features/bookings/server";
import type { ActionResult } from "@/features/bookings/types";
import { BAN_REASONS, MANUAL_TAGS, type BanReason, type TagKey } from "./types";

const id = z.string().regex(ID_RE);
const bad = { ok: false as const, code: "validation_failed", message: "" };
const done = (r: ActionResult<unknown>): ActionResult => {
  if (!r.ok) return r;
  revalidatePath("/workspace/guests");
  return { ok: true, data: null };
};

/** Replace the manual tags (route 325). */
export async function setGuestTags(guestId: string, manualTags: TagKey[]): Promise<ActionResult> {
  const p = z.array(z.enum(MANUAL_TAGS as [TagKey, ...TagKey[]])).max(2).safeParse(manualTags);
  if (!id.safeParse(guestId).success || !p.success) return bad;
  return done(await run(() => adminApiCall(`/v1/admin/guests/${guestId}/tags`, { method: "PUT", body: { manualTags: [...new Set(p.data)] } })));
}

/** Add a team note (route 326). */
export async function addGuestNote(guestId: string, text: string): Promise<ActionResult> {
  const p = z.string().trim().min(1).max(500).safeParse(text);
  if (!id.safeParse(guestId).success || !p.success) return bad;
  return done(await run(() => adminApiCall(`/v1/admin/guests/${guestId}/notes`, { method: "POST", body: { text: p.data } })));
}

/** Delete a note (route 327). */
export async function deleteGuestNote(guestId: string, noteId: string): Promise<ActionResult> {
  if (!id.safeParse(guestId).success || !id.safeParse(noteId).success) return bad;
  return done(await run(() => adminApiCall(`/v1/admin/guests/${guestId}/notes/${noteId}`, { method: "DELETE" })));
}

const banSchema = z.object({
  reason: z.enum(BAN_REASONS as [BanReason, ...BanReason[]]),
  durationMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]),
  note: z.string().trim().min(1).max(500),
});

/** Ban at the door (route 328). */
export async function banGuest(guestId: string, input: z.input<typeof banSchema>): Promise<ActionResult> {
  const p = banSchema.safeParse(input);
  if (!id.safeParse(guestId).success || !p.success) return bad;
  return done(await run(() => adminApiCall(`/v1/admin/guests/${guestId}/ban`, { method: "PUT", body: p.data })));
}

/** Lift a ban (route 329). */
export async function liftBan(guestId: string): Promise<ActionResult> {
  if (!id.safeParse(guestId).success) return bad;
  return done(await run(() => adminApiCall(`/v1/admin/guests/${guestId}/ban`, { method: "DELETE" })));
}

/** GDPR erasure for this partner (route 330). Irreversible. */
export async function eraseGuest(guestId: string): Promise<ActionResult> {
  if (!id.safeParse(guestId).success) return bad;
  return done(await run(() => adminApiCall(`/v1/admin/guests/${guestId}/erase`, { method: "POST", body: { confirm: true } })));
}
