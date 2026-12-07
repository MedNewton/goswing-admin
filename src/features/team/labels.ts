import type { MemberRole, Permission } from "@/workspace/context";
import type { ActivityItem } from "./types";

/** The wsTeam `t()` (server or client). */
type TeamT = (key: TeamKey, vars?: Record<string, string | number>) => string;

type TeamKey =
  | "permEntry" | "permMusic" | "permSocial" | "roleOwner" | "roleAdmin" | "roleMember" | "someone"
  | ErrKey | ActKey;

const ERRORS = [
  "missing", "forbidden_permission", "owner_protected", "cannot_edit_self", "already_member", "invitation_exists",
  "invalid_recipient", "permission_required", "event_required", "phone_unavailable", "legacy_one_permission",
  "legacy_event_access", "rate_limited", "step_up_required", "confirm_name", "invitation_not_pending", "unknown_event",
] as const;
type ErrKey = `err_${(typeof ERRORS)[number]}` | "err_generic";

/** Translated message for a failed action. */
export function errorText(t: TeamT, code: string): string {
  return (ERRORS as readonly string[]).includes(code) ? t(`err_${code}` as ErrKey) : t("err_generic");
}

export const PERM_KEY: Record<Permission, "permEntry" | "permMusic" | "permSocial"> = { entry: "permEntry", music: "permMusic", social: "permSocial" };

export const ROLE_KEY: Record<MemberRole, "roleOwner" | "roleAdmin" | "roleMember"> = { owner: "roleOwner", admin: "roleAdmin", member: "roleMember" };

/** Pill colours per permission (tokens). */
export const PERM_TONE: Record<Permission | "admin", { on: string; off: string }> = {
  entry: { on: "border-transparent bg-success-soft text-success", off: "border-line bg-surface text-subtle" },
  music: { on: "border-transparent bg-live-soft text-live-ink", off: "border-line bg-surface text-subtle" },
  social: { on: "border-transparent bg-brand-soft text-brand-ink", off: "border-line bg-surface text-subtle" },
  admin: { on: "border-transparent bg-ink text-white", off: "border-line bg-surface text-subtle" },
};

const ACTIONS = [
  "door.checkins", "door.payment", "invitation.sent", "invitation.revoked", "invitation.accepted", "invitation.declined",
  "member.permissionsChanged", "member.roleChanged", "member.removed", "member.left", "ownership.transferred",
  "review.replied", "voteList.published", "voteList.closed", "event.created", "event.published", "event.cancelled",
  "event.salesPaused", "verification.submitted", "agreement.signed", "page.updated",
] as const;
type ActKey =
  | "act_door_checkins" | "act_door_payment" | "act_invitation_sent" | "act_invitation_revoked" | "act_invitation_accepted"
  | "act_invitation_declined" | "act_member_permissionsGave" | "act_member_permissionsChanged" | "act_member_roleChanged"
  | "act_member_removed" | "act_member_left" | "act_ownership_transferred" | "act_review_replied" | "act_voteList_published"
  | "act_voteList_closed" | "act_event_created" | "act_event_published" | "act_event_cancelled" | "act_event_salesPaused"
  | "act_verification_submitted" | "act_agreement_signed" | "act_page_updated" | "act_generic";

/** "Karim B. checked in 146 guests · Deep House Session" from an activity row (§ F.5). */
export function activitySentence(t: TeamT, a: ActivityItem): string {
  const actor = a.actorName ?? t("someone");
  const subject = a.subjectLabel ?? "";
  const vars = { actor, subject, count: a.count };
  let text: string;
  const added = Array.isArray(a.details.added) ? (a.details.added as string[]).filter((p): p is Permission => p === "entry" || p === "music" || p === "social") : [];
  if (a.action === "member.permissionsChanged" && added.length > 0) {
    text = t("act_member_permissionsGave", { ...vars, perms: added.map((p) => t(PERM_KEY[p])).join(", ") });
  } else if ((ACTIONS as readonly string[]).includes(a.action)) {
    text = t(`act_${a.action.replace(".", "_")}` as ActKey, vars);
  } else {
    text = t("act_generic", vars);
  }
  return a.targetLabel ? `${text} · ${a.targetLabel}` : text;
}

export type { TeamT };
