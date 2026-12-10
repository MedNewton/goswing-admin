import { Mail } from "lucide-react";
import type { ReadyWorkspace } from "../guards";
import { getT } from "@/i18n/server";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { Page, PageHeader } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { loadSentInvitations, loadTeam } from "@/features/onboarding/pending/data";
import { InviteForm } from "@/features/onboarding/pending/InviteForm";
import { personName } from "../names";

/** Team while unverified (design newTeam): members + pending invitations + invite form (routes 109, 243, 242). */
export async function NewTeam({ ws }: { ws: ReadyWorkspace }) {
  const [t, team, invites] = await Promise.all([getT("wsPending"), loadTeam(), loadSentInvitations()]);

  const roleName = (role: string) => (role === "owner" ? t("roleOwner") : role === "admin" ? t("roleAdmin") : t("roleMember"));
  const perms = (p: string[]) =>
    p
      .map((x) => (x === "entry" ? t("permEntry") : x === "music" ? t("permMusic") : x === "social" ? t("permSocial") : null))
      .filter(Boolean)
      .join(", ");
  const roleLine = (role: string, p: string[]) => (role === "member" && p.length ? perms(p) : roleName(role));

  const others = team.status === "ok" ? team.data.filter((m) => !m.isYou) : [];
  const pending = invites.status === "ok" ? invites.data : [];
  const loadFailed = team.status !== "ok" || invites.status !== "ok";
  const canInvite = invites.status !== "missing" && invites.status !== "forbidden";

  return (
    <Page width="narrow">
      <PageHeader title={t("teamTitle")} sub={t("teamSub")} />

      <section className="flex flex-col gap-3 rounded-card bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("membersEyebrow")}</span>
          <h2 className="m-0 text-lg font-extrabold text-ink">{t("membersTitle")}</h2>
        </div>
        <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
          <li className="flex min-w-0 items-center gap-3 py-3">
            <Avatar name={ws.user.displayName || ws.user.email} src={ws.user.avatarUrl} size={44} />
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-ink">
                {ws.user.displayName || ws.user.email} {t("you")}
              </b>
              {ws.user.email ? <span className="truncate text-[13px] text-muted">{ws.user.email}</span> : null}
            </span>
            <Badge tone={ws.role === "owner" ? "dark" : "neutral"} size="sm">
              {roleName(ws.role)}
            </Badge>
          </li>
          {others.map((m) => (
            <li key={m.memberId} className="flex min-w-0 items-center gap-3 py-3">
              <Avatar name={personName(m.displayName) ?? m.email} src={m.avatarUrl} size={44} />
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-ink">{personName(m.displayName) ?? m.email ?? m.phone}</b>
                {m.email ?? m.phone ? <span className="truncate text-[13px] text-muted">{m.email ?? m.phone}</span> : null}
              </span>
              <Badge tone={m.role === "member" ? "brand" : "neutral"} size="sm">
                {roleLine(m.role, m.permissions)}
              </Badge>
            </li>
          ))}
          {pending.map((iv) => (
            <li key={iv.id} className="flex min-w-0 items-center gap-3 py-3">
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-bg text-muted">
                <Mail size={20} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-ink">{iv.email ?? iv.phone}</b>
                <span className="truncate text-[13px] text-muted">{t("inviteSent", { role: roleLine(iv.role, iv.permissions) })}</span>
              </span>
              <Badge tone="warning" size="sm">
                {t("pending")}
              </Badge>
            </li>
          ))}
        </ul>
        {loadFailed ? <p className="m-0 text-[13px] text-muted">{t("membersMissing")}</p> : null}
      </section>

      <section className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("inviteEyebrow")}</span>
          <h2 className="m-0 text-lg font-extrabold text-ink">{t("inviteTitle")}</h2>
        </div>
        {!canInvite ? <Notice tone="info">{invites.status === "forbidden" ? t("inviteForbidden") : t("inviteMissing")}</Notice> : null}
        <InviteForm disabled={!canInvite} />
      </section>
    </Page>
  );
}
