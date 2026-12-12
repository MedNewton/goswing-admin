import Link from "next/link";
import { Check, Clock, Lock } from "lucide-react";
import type { ReadyWorkspace } from "../guards";
import { getT } from "@/i18n/server";
import { Badge, type Tone } from "@/ui/Badge";
import { ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import { loadSetup, type TaskStatus } from "@/features/onboarding/pending/data";
import { PendingHero, VERIFICATION_HREF, pendingStatus } from "@/features/onboarding/pending/Hero";
import { PagePreview } from "@/features/onboarding/pending/PagePreview";

type Task = { key: string; title: string; desc: string; tag: string; tone: Tone; status: TaskStatus | "soon"; href?: string; cta?: string; primary?: boolean };

/** Setup checklist home for an unverified partner (design newHome, route 231). */
export async function NewHome({ ws }: { ws: ReadyWorkspace }) {
  const [t, setup] = await Promise.all([getT("wsPending"), loadSetup()]);
  const s = setup.status === "ok" ? setup.data : null;
  const venue = ws.partner.partnerType === "venue";
  const status = pendingStatus(ws);
  const task = (k: string) => s?.tasks.find((x) => x.key === k)?.status;

  const verif: TaskStatus = task("verification") ?? (status === "review" ? "in_review" : "todo");
  const team: TaskStatus = task("team") ?? (s?.team ? (s.team.memberCount > 1 ? "done" : s.team.pendingInvitationCount > 0 ? "in_progress" : "todo") : "todo");
  const page: TaskStatus | null = task("page") ?? (s?.page ? (s.page.missing.length ? "in_progress" : "done") : null);

  const tasks: Task[] = [
    {
      key: "verification",
      title: t("taskVerif"),
      desc: verif === "in_review" ? t("taskVerifReview") : status === "rejected" ? t("taskVerifRejected") : venue ? t("taskVerifVenue") : t("taskVerifOrg"),
      tag: verif === "in_review" ? t("tagInReview") : verif === "done" ? t("tagDone") : t("tagRequired"),
      tone: verif === "in_review" ? "brand" : verif === "done" ? "success" : "live",
      status: verif,
      href: VERIFICATION_HREF,
      cta: verif === "todo" ? t("ctaStart") : t("ctaOpen"),
      primary: verif === "todo",
    },
    { key: "payout", title: t("taskPayout"), desc: t("taskPayoutSub"), tag: t("tagComingSoon"), tone: "neutral", status: "soon" },
    {
      key: "team",
      title: t("taskTeam"),
      desc: t("taskTeamSub"),
      tag: team === "done" ? t("tagDone") : team === "in_progress" ? t("tagInProgress") : t("tagOptional"),
      tone: team === "done" ? "success" : team === "in_progress" ? "brand" : "outline",
      status: team,
      href: "/workspace/team",
      cta: t("ctaInvite"),
    },
    {
      key: "page",
      title: venue ? t("taskPageVenue") : t("taskPageOrg"),
      desc: venue ? t("taskPageSubVenue") : t("taskPageSubOrg"),
      tag: page === "done" ? t("tagDone") : page ? t("tagToComplete") : t("tagOptional"),
      tone: page === "done" ? "success" : page ? "warning" : "outline",
      status: page ?? "todo",
      href: venue ? "/workspace/venues" : "/workspace/page",
      cta: t("ctaOpen"),
    },
  ];

  const unlocks = [t("unlockEvents"), t("unlockBookings"), t("unlockDoor"), t("unlockGuests"), t("unlockMusic"), t("unlockReviews"), t("unlockAnalytics"), t("unlockMarketing"), t("unlockLive")];

  return (
    <Page>
      <PendingHero ws={ws} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-extrabold tracking-[0.1em] text-live-ink">{t("readyEyebrow")}</span>
              <h2 className="m-0 text-lg font-extrabold text-ink">{t("readyTitle")}</h2>
              <p className="m-0 text-sm text-muted">{t("readySub")}</p>
            </div>
            {setup.status !== "ok" && setup.status !== "missing" ? <Notice tone="warning">{t("setupMissing")}</Notice> : null}
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              {tasks.map((x, i) => (
                <li key={x.key} className="flex min-w-0 flex-wrap items-center gap-3.5 rounded-panel bg-bg p-4 sm:flex-nowrap">
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold",
                      x.status === "done" ? "bg-success text-white" : x.status === "in_review" ? "bg-brand text-white" : "border-2 border-line-strong bg-surface text-ink",
                    )}
                  >
                    {x.status === "done" ? <Check size={16} /> : x.status === "in_review" ? <Clock size={16} /> : i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 basis-[200px] flex-col gap-0.5">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <b className="text-ink">{x.title}</b>
                      <Badge tone={x.tone} size="sm">
                        {x.tag}
                      </Badge>
                    </span>
                    <span className="text-sm text-muted">{x.desc}</span>
                  </span>
                  {x.href && x.cta ? (
                    <ButtonLink href={x.href} size="sm" variant={x.primary ? "primary" : "secondary"} className="ml-auto">
                      {x.cta}
                    </ButtonLink>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>

          <div className="flex min-w-0 flex-wrap items-center gap-4 rounded-card border-2 border-dashed border-line-strong bg-surface p-5 sm:p-6">
            <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-tile bg-bg text-subtle">
              <Lock size={24} />
            </span>
            <div className="flex min-w-0 flex-1 basis-[220px] flex-col gap-0.5">
              <b className="text-ink">{t("firstEventTitle")}</b>
              <span className="text-sm text-muted">{t("firstEventSub", { name: ws.partner.name })}</span>
            </div>
            <span title={t("lockedHint")} aria-disabled className="inline-flex h-10 shrink-0 cursor-not-allowed items-center gap-2 whitespace-nowrap rounded-full bg-surface-2 px-4 text-[13px] font-extrabold text-muted">
              <Lock size={14} aria-hidden />
              {t("createEvent")}
            </span>
          </div>

          <section className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("unlocksEyebrow")}</span>
              <h2 className="m-0 text-lg font-extrabold text-ink">{t("unlocksTitle")}</h2>
            </div>
            <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {unlocks.map((u) => (
                <li key={u} className="flex min-w-0 items-center gap-2.5 rounded-tile bg-bg px-3.5 py-3 text-sm font-bold text-ink-2">
                  <Lock size={16} className="shrink-0 text-subtle" aria-hidden />
                  <span className="min-w-0">{u}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <PagePreview
          ws={ws}
          preview={s?.preview ?? null}
          footer={
            <>
              <Link href={venue ? "/workspace/venues" : "/workspace/page"} className="text-sm font-extrabold">
                {t("editPage")}
              </Link>
              <span className="text-[13px] text-muted">{t("guestsSeeIt")}</span>
            </>
          }
        />
      </div>
    </Page>
  );
}
