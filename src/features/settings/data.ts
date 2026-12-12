import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { personName } from "@/workspace/names";

/** Route 62 (EXT § S.2). Email is read-only here: Clerk owns it. */
export type Profile = { displayName: string; email: string | null; phone: string; occupation: string; avatarUrl: string | null };

type RawProfile = { userId?: string | null; displayName?: string | null; email?: string | null; phone?: string | null; occupation?: string | null; avatarUrl?: string | null };

export async function loadProfile(): Promise<Attempt<Profile>> {
  const r = await attempt(() => adminApiCall<RawProfile>("/v1/admin/me/profile"));
  if (r.status !== "ok") return r;
  const p = r.data;
  return { status: "ok", data: { displayName: personName(p.displayName, p.userId) ?? "", email: p.email ?? null, phone: p.phone ?? "", occupation: p.occupation ?? "", avatarUrl: p.avatarUrl ?? null } };
}

/** Partner notification types (§ S.4). Money types stay hidden in test mode (§ A.9). */
export const NOTIF_TYPES = ["newBooking", "dailySummary", "hostingRequest", "reportsReviews", "refundsDisputes", "payouts", "teamActivity"] as const;
export type NotifType = (typeof NOTIF_TYPES)[number];
export const HIDDEN_IN_TEST_MODE: readonly NotifType[] = ["refundsDisputes", "payouts"];

export type NotifPref = { type: NotifType; email: boolean; push: boolean; channels: ("email" | "push")[] };

type RawPrefs = { items?: { type: string; email?: boolean; push?: boolean; channels?: string[] }[] };

/** Route 253, for the active partner. */
export async function loadNotificationPrefs(paymentsEnabled: boolean): Promise<Attempt<NotifPref[]>> {
  const r = await attempt(() => adminApiCall<RawPrefs>("/v1/admin/me/notification-preferences"));
  if (r.status !== "ok") return r;
  const items = (r.data.items ?? [])
    .filter((i): i is { type: NotifType; email?: boolean; push?: boolean; channels?: string[] } => (NOTIF_TYPES as readonly string[]).includes(i.type))
    .filter((i) => paymentsEnabled || !HIDDEN_IN_TEST_MODE.includes(i.type))
    .map((i) => ({
      type: i.type,
      email: i.email ?? false,
      push: i.push ?? false,
      channels: (i.channels ?? ["email", "push"]).filter((c): c is "email" | "push" => c === "email" || c === "push"),
    }));
  items.sort((a, b) => NOTIF_TYPES.indexOf(a.type) - NOTIF_TYPES.indexOf(b.type));
  return { status: "ok", data: items };
}
