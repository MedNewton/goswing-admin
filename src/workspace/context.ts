import "server-only";

import { auth } from "@clerk/nextjs/server";
import { cache } from "react";
import { adminApiCall, attempt, attemptOr } from "@/lib/api/client";
import { cleanInitials, initialsOf, personName } from "./names";

/**
 * Who is using the workspace and as which partner.
 * Reads route 60 (Phase 5 § D.3). Older servers return only the legacy
 * fields `{ userId, role, needsOnboarding, organizer }`, so every new field
 * has a fallback:
 *   - no `membership` → role mapped from the legacy role (§ F.6);
 *   - no `verificationStatus` → "verified" (existing partners are grandfathered);
 *   - no `partnerType` → "organizer";
 *   - no `timezone` (the live server sends `null`) → see `partnerTimeZone()`.
 */

export type PartnerType = "venue" | "organizer";
export type MemberRole = "owner" | "admin" | "member";
export type Permission = "entry" | "music" | "social";
export type VerificationStatus = "needed" | "review" | "verified" | "rejected";

export type Membership = {
  organizerId: string;
  name: string;
  slug: string | null;
  initials: string;
  logoUrl: string | null;
  partnerType: PartnerType;
  verificationStatus: VerificationStatus;
  role: MemberRole;
};

export type Workspace = {
  userId: string;
  user: { displayName: string; email: string | null; avatarUrl: string | null };
  needsOnboarding: boolean;
  onboardingStep: number | null;
  pendingInvitationCount: number;
  partner: {
    id: string;
    name: string;
    slug: string | null;
    logoUrl: string | null;
    partnerType: PartnerType;
    currency: string;
    timezone: string;
    verificationStatus: VerificationStatus;
    submittedAt: string | null;
    agreement: { mustAccept: boolean; acceptBy: string | null } | null;
  } | null;
  role: MemberRole;
  permissions: Permission[];
  /** owner/admin use the web workspace; members use the app (§ F.1). */
  webWorkspace: boolean;
  /** Not verified yet → "new partner" screens (§ D.9). */
  isPending: boolean;
  memberships: Membership[];
  /** Test mode (§ A.9): finance, payouts and commission are "Coming soon". */
  paymentsEnabled: boolean;
};

type RawContext = {
  userId: string;
  role?: "admin" | "dj" | "entrance_manager" | "finance_manager";
  needsOnboarding?: boolean;
  organizer?: { id: string; name: string; email: string | null; partnerType?: PartnerType } | null;
  user?: { displayName?: string; email?: string | null; avatarUrl?: string | null } | null;
  onboarding?: { step?: number | null } | null;
  pendingInvitationCount?: number;
  activePartner?: {
    id: string;
    name: string;
    slug?: string | null;
    logoUrl?: string | null;
    partnerType?: PartnerType;
    currency?: string;
    timezone?: string | null;
    verificationStatus?: VerificationStatus;
    submittedAt?: string | null;
    agreement?: { mustAccept?: boolean; acceptBy?: string | null } | null;
  } | null;
  membership?: { role: MemberRole; permissions?: Permission[] } | null;
  capabilities?: { webWorkspace?: boolean } | null;
};

type RawMembership = Partial<Membership> & { organizerId: string; name: string };

function legacyRole(role: RawContext["role"]): { role: MemberRole; permissions: Permission[] } {
  switch (role) {
    case "dj":
      return { role: "member", permissions: ["music"] };
    case "entrance_manager":
      return { role: "member", permissions: ["entry"] };
    default:
      return { role: "admin", permissions: ["entry", "music", "social"] };
  }
}

function validZone(tz: unknown): string | null {
  if (typeof tz !== "string" || tz.trim() === "") return null;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

/**
 * Time zone used to show the partner's dates. Route 60 should send
 * `activePartner.timezone`, but the live server sends `null`. Fallbacks, in order:
 *   1. the partner's first active venue (route 81, venue partners): where its events happen;
 *   2. the user's own setting (`/v1/me/settings.timeZone`, § S.3);
 *   3. UTC (never a guessed city).
 */
async function partnerTimeZone(sent: string | null | undefined, partnerType: PartnerType): Promise<string> {
  const direct = validZone(sent);
  if (direct) return direct;
  if (partnerType === "venue") {
    const venues = await attemptOr(() => adminApiCall<{ items?: { timezone?: string | null; isActive?: boolean }[] }>("/v1/admin/venues"), { items: [] });
    const list = Array.isArray(venues.items) ? venues.items : [];
    const tz = validZone(list.find((v) => v.isActive !== false && validZone(v.timezone))?.timezone);
    if (tz) return tz;
  }
  const me = await attemptOr(() => adminApiCall<{ timeZone?: string | null }>("/v1/me/settings"), {});
  return validZone(me.timeZone) ?? "UTC";
}

/** One fetch per request (React cache). Returns null when signed out. */
export const getWorkspace = cache(async (): Promise<Workspace | null> => {
  const { userId } = await auth();
  if (!userId) return null;

  const ctx = await attempt(() => adminApiCall<RawContext>("/v1/admin/me/context"));
  if (ctx.status !== "ok") {
    // API down: let pages render their own error states, signed in but without a partner.
    return {
      userId,
      user: { displayName: "", email: null, avatarUrl: null },
      needsOnboarding: false,
      onboardingStep: null,
      pendingInvitationCount: 0,
      partner: null,
      role: "admin",
      permissions: [],
      webWorkspace: true,
      isPending: false,
      memberships: [],
      paymentsEnabled: false,
    };
  }
  const c = ctx.data;
  const ap = c.activePartner ?? (c.organizer ? { id: c.organizer.id, name: c.organizer.name, partnerType: c.organizer.partnerType } : null);
  const m = c.membership ?? legacyRole(c.role);
  const verificationStatus: VerificationStatus = ap?.verificationStatus ?? "verified";

  const partnerType: PartnerType = ap?.partnerType ?? "organizer";
  const [timezone, raw] = await Promise.all([
    ap ? partnerTimeZone(ap.timezone, partnerType) : Promise.resolve("UTC"),
    attemptOr(() => adminApiCall<{ items: RawMembership[] }>("/v1/admin/memberships"), { items: [] }),
  ]);

  const partner = ap
    ? {
        id: ap.id,
        name: ap.name,
        slug: ap.slug ?? null,
        logoUrl: ap.logoUrl ?? null,
        partnerType,
        currency: ap.currency ?? "EUR",
        timezone,
        verificationStatus,
        submittedAt: ap.submittedAt ?? null,
        agreement: ap.agreement ? { mustAccept: !!ap.agreement.mustAccept, acceptBy: ap.agreement.acceptBy ?? null } : null,
      }
    : null;

  const memberships: Membership[] = (raw.items ?? []).map((x) => ({
    organizerId: x.organizerId,
    name: x.name,
    slug: x.slug ?? null,
    initials: cleanInitials(x.initials, x.name),
    logoUrl: x.logoUrl ?? null,
    partnerType: x.partnerType ?? "organizer",
    verificationStatus: x.verificationStatus ?? "verified",
    role: x.role ?? "admin",
  }));
  if (memberships.length === 0 && partner) {
    memberships.push({ organizerId: partner.id, name: partner.name, slug: partner.slug, initials: initialsOf(partner.name), logoUrl: partner.logoUrl, partnerType: partner.partnerType, verificationStatus, role: m.role });
  }

  return {
    userId: c.userId,
    user: {
      // Without a profile name the API echoes the Clerk user id: show the email instead (TopBar).
      displayName: c.user ? (personName(c.user.displayName, c.userId) ?? "") : (c.organizer?.name ?? ""),
      email: c.user?.email ?? c.organizer?.email ?? null,
      avatarUrl: c.user?.avatarUrl ?? null,
    },
    needsOnboarding: c.needsOnboarding ?? !ap,
    onboardingStep: c.onboarding?.step ?? null,
    pendingInvitationCount: c.pendingInvitationCount ?? 0,
    partner,
    role: m.role,
    permissions: m.permissions ?? [],
    webWorkspace: c.capabilities?.webWorkspace ?? m.role !== "member",
    isPending: partner ? verificationStatus !== "verified" : false,
    memberships,
    paymentsEnabled: false,
  };
});

export const canManageTeam = (w: Workspace) => w.role === "owner" || w.role === "admin";
export const isOwner = (w: Workspace) => w.role === "owner";
