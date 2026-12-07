import { Lock, Plus, Users } from "lucide-react";
import { getT, type T as Translate } from "@/i18n/server";
import { Avatar } from "@/ui/Avatar";
import { ButtonLink } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Page, PageHeader } from "@/ui/Page";
import { EmptyState, Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import type { ReadyWorkspace } from "@/workspace/guards";
import { ActivityExportButton, ActivityLog } from "./ActivityLog";
import { loadActivity, loadArtists, loadInvitations, loadPickableEvents, loadTeam } from "./data";
import { InvitationsList } from "./InvitationsList";
import { PERM_TONE } from "./labels";
import { MembersCard } from "./MembersCard";
import { TransferOwnership } from "./TransferOwnership";
import type { TeamArtist, TeamCounts } from "./types";

/** Team & permissions (design `team`, S_WsTeam). */
export async function TeamScreen({ ws }: { ws: ReadyWorkspace }) {
  const t = await getT("wsTeam");
  const [team, invitations, artists, activity, events] = await Promise.all([loadTeam(ws), loadInvitations(), loadArtists(), loadActivity(), loadPickableEvents()]);
  const isOwner = ws.role === "owner";

  if (team.status === "forbidden") {
    return (
      <Page>
        <PageHeader title={t("title")} sub={t("sub")} />
        <Card>
          <EmptyState icon={<Lock size={26} />} title={t("noAccessTitle")}>{t("noAccessBody", { name: ws.partner.name })}</EmptyState>
        </Card>
      </Page>
    );
  }

  const data = team.status === "ok" ? team.data : null;
  const candidates = (data?.members ?? []).filter((m) => m.role !== "owner" && !m.isYou).map((m) => ({ memberId: m.memberId, name: m.displayName }));

  return (
    <Page>
      <PageHeader
        title={t("title")}
        sub={t("sub")}
        actions={
          <>
            {isOwner && data ? <TransferOwnership partnerName={ws.partner.name} candidates={candidates} /> : null}
            <ButtonLink href="/workspace/team/invite" icon={<Plus size={16} strokeWidth={2.8} />}>{t("invite")}</ButtonLink>
          </>
        }
      />

      {data ? (
        <>
          {data.legacy ? <Notice>{t("legacyNotice")}</Notice> : null}
          <PermissionCards counts={data.counts} partnerName={ws.partner.name} t={t} />
          <MembersCard members={data.members} legacy={data.legacy} isOwner={isOwner} partnerName={ws.partner.name} events={events} />
          {data.members.length <= 1 ? (
            <Card>
              <EmptyState compact icon={<Users size={26} />} title={t("membersEmptyTitle")} actions={<ButtonLink href="/workspace/team/invite" icon={<Plus size={16} strokeWidth={2.8} />}>{t("invite")}</ButtonLink>}>
                {t("membersEmptyBody")}
              </EmptyState>
            </Card>
          ) : null}
        </>
      ) : (
        <Card>
          <EmptyState compact title={t("loadError")} actions={<ButtonLink href="/workspace/team" variant="secondary">{t("retry")}</ButtonLink>} />
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="m-0 text-lg font-extrabold text-ink">{t("invitesTitle")}</h2>
          {invitations.status === "ok" ? (
            <InvitationsList invitations={invitations.data} />
          ) : (
            <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{t("invitesError")}</p>
          )}
          {artists.status === "ok" ? (
            <>
              <h3 className="m-0 pt-2 text-base font-extrabold text-ink">{t("artistsTitle")}</h3>
              <ArtistsList artists={artists.data} t={t} />
            </>
          ) : null}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="m-0 text-lg font-extrabold text-ink">{t("activityTitle")}</h2>
            {activity.status === "ok" && activity.data.items.length > 0 ? <ActivityExportButton /> : null}
          </div>
          {activity.status === "ok" ? (
            <ActivityLog initial={activity.data} timeZone={ws.partner.timezone} />
          ) : (
            <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{activity.status === "missing" ? t("soon") : t("loadError")}</p>
          )}
        </Card>
      </div>
    </Page>
  );
}

type T = Translate<"wsTeam">;

function PermissionCards({ counts, partnerName, t }: { counts: TeamCounts; partnerName: string; t: T }) {
  const cards = [
    { key: "entry" as const, name: t("permEntry"), text: t("permEntryText"), count: counts.entry },
    { key: "music" as const, name: t("permMusic"), text: t("permMusicText"), count: counts.music },
    { key: "social" as const, name: t("permSocial"), text: t("permSocialText", { name: partnerName }), count: counts.social },
    { key: "admin" as const, name: t("permAdmin"), text: t("permAdminText"), count: counts.admin },
  ];
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => (
        <li key={c.key} className="flex min-w-0 flex-col gap-2 rounded-[24px] bg-surface p-5">
          <span className="flex items-center justify-between gap-2">
            <span className={cn("truncate rounded-full px-3 py-1.5 text-[13px] font-extrabold", PERM_TONE[c.key].on)}>{c.name}</span>
            <span className="text-[22px] font-extrabold tabular text-ink" aria-label={t("permCountAria", { perm: c.name, count: c.count })}>{c.count}</span>
          </span>
          <span className="text-[13px] leading-relaxed text-muted">{c.text}</span>
        </li>
      ))}
    </ul>
  );
}

function ArtistsList({ artists, t }: { artists: TeamArtist[]; t: T }) {
  if (artists.length === 0) return <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{t("artistsEmpty")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {artists.map((a) => (
        <li key={a.artistId} className="flex items-center gap-3 rounded-panel bg-live-soft px-3.5 py-3">
          <Avatar name={a.name} src={a.avatarUrl} size={40} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-extrabold text-ink">{a.name}</span>
            <span className="text-xs text-live-ink">{a.musicAccess ? t("artistsEvents", { count: a.events.length }) : t("artistsPending")}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
