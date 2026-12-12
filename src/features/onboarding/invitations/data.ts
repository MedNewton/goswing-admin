import "server-only";

import { adminApiCall, anonApiCall, attempt, type Attempt } from "@/lib/api/client";

export type InvitePartner = { id: string; name: string; logoUrl: string | null; partnerType: "venue" | "organizer" };

/** Route 247 item. */
export type MyInvitation = {
  id: string;
  token: string;
  partner: InvitePartner;
  invitedBy: { displayName: string | null } | null;
  role: "owner" | "admin" | "member";
  permissions: string[];
  expiresAt: string | null;
};

/** Route 246. */
export type InvitationPreview = {
  partner: InvitePartner;
  invitedBy: { displayName: string | null } | null;
  role: "owner" | "admin" | "member";
  permissions: string[];
  channel: "email" | "sms" | null;
  maskedRecipient: string | null;
  status: "pending" | "accepted" | "declined" | "expired" | "revoked";
  expiresAt: string | null;
};

export const isToken = (t: string) => /^[\w-]{8,200}$/.test(t);

type RawPartner = { id?: string; name?: string; logoUrl?: string | null; partnerType?: string | null } | null | undefined;
const partnerOf = (p: RawPartner): InvitePartner => ({
  id: p?.id ?? "",
  name: p?.name ?? "",
  logoUrl: p?.logoUrl ?? null,
  partnerType: p?.partnerType === "venue" ? "venue" : "organizer",
});
const roleOf = (r: unknown): "owner" | "admin" | "member" => (r === "owner" || r === "admin" ? r : "member");
const perms = (p: unknown) => (Array.isArray(p) ? p.filter((x): x is string => typeof x === "string") : []);

/** Route 247: the signed-in user's pending invitations. */
export async function loadMyInvitations(): Promise<Attempt<MyInvitation[]>> {
  type Raw = { items?: (Partial<Omit<MyInvitation, "partner">> & { partner?: RawPartner })[] };
  const r = await attempt(() => adminApiCall<Raw>("/v1/me/team-invitations"));
  if (r.status !== "ok") return r;
  const items = (r.data.items ?? [])
    .filter((x) => typeof x.token === "string" && isToken(x.token))
    .map((x) => ({
      id: x.id ?? x.token!,
      token: x.token!,
      partner: partnerOf(x.partner),
      invitedBy: x.invitedBy ?? null,
      role: roleOf(x.role),
      permissions: perms(x.permissions),
      expiresAt: x.expiresAt ?? null,
    }));
  return { status: "ok", data: items };
}

/** Route 246: invitation landing (works signed out with the API key). */
export async function loadInvitation(token: string, signedIn: boolean): Promise<Attempt<InvitationPreview>> {
  type Raw = Partial<Omit<InvitationPreview, "partner">> & { partner?: RawPartner };
  const path = `/v1/team-invitations/${encodeURIComponent(token)}`;
  const r = await attempt(() => (signedIn ? adminApiCall<Raw>(path) : anonApiCall<Raw>(path, { revalidate: 0 })));
  if (r.status !== "ok") return r;
  const d = r.data;
  const status = d.status && ["pending", "accepted", "declined", "expired", "revoked"].includes(d.status) ? d.status : "pending";
  return {
    status: "ok",
    data: {
      partner: partnerOf(d.partner),
      invitedBy: d.invitedBy ?? null,
      role: roleOf(d.role),
      permissions: perms(d.permissions),
      channel: d.channel === "sms" || d.channel === "email" ? d.channel : null,
      maskedRecipient: d.maskedRecipient ?? null,
      status,
      expiresAt: d.expiresAt ?? null,
    },
  };
}
