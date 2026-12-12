import Link from "next/link";
import { getT, type T as Translate } from "@/i18n/server";
import { ButtonLink } from "@/ui/Button";
import { Card, CardHeader } from "@/ui/Card";
import { Page, PageHeader } from "@/ui/Page";
import { cn } from "@/ui/cn";
import type { ReadyWorkspace } from "@/workspace/guards";
import { profileSub } from "@/workspace/shell/profileSub";
import { AccountSection } from "./AccountSection";
import { loadNotificationPrefs, loadProfile } from "./data";
import { NotificationsForm } from "./NotificationsForm";
import { PartnersList, type PartnerRow } from "./PartnersList";
import { ProfileForm } from "./ProfileForm";

export const SETTINGS_TABS = ["profile", "partners", "notifications", "account"] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

const TAB_LABEL: Record<SettingsTab, "tabProfile" | "tabPartners" | "tabNotifications" | "tabAccount"> = {
  profile: "tabProfile",
  partners: "tabPartners",
  notifications: "tabNotifications",
  account: "tabAccount",
};

/** Account settings (design `profile`, S_WsAccount). `tab` comes from `?tab=`. */
export async function SettingsScreen({ ws, tab }: { ws: ReadyWorkspace; tab: SettingsTab }) {
  const t = await getT("wsSettings");

  return (
    <Page>
      <PageHeader title={t("title")} sub={t("sub")} />
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-6">
        <nav aria-label={t("navLabel")} className="min-w-0 md:sticky md:top-24 md:w-[240px] md:shrink-0">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 md:mx-0 md:flex-col md:gap-0.5 md:rounded-panel md:bg-surface md:p-2.5">
            <span className="hidden px-2.5 py-2 text-xs font-extrabold uppercase tracking-[0.08em] text-muted md:block">{t("navHeading")}</span>
            {SETTINGS_TABS.map((k) => {
              const on = k === tab;
              return (
                <Link
                  key={k}
                  href={k === "profile" ? "/workspace/settings" : `/workspace/settings?tab=${k}`}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm no-underline md:rounded-[14px] md:px-3",
                    on ? "bg-brand-soft font-extrabold text-brand-ink hover:text-brand-ink" : "bg-surface font-semibold text-ink-2 hover:text-ink md:bg-transparent md:hover:bg-bg",
                  )}
                >
                  {t(TAB_LABEL[k])}
                </Link>
              );
            })}
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {tab === "profile" ? <ProfileTab ws={ws} t={t} /> : null}
          {tab === "partners" ? <PartnersTab ws={ws} t={t} /> : null}
          {tab === "notifications" ? <NotificationsTab ws={ws} t={t} /> : null}
          {tab === "account" ? <AccountSection ownedPartners={ws.memberships.filter((m) => m.role === "owner").map((m) => m.name)} /> : null}
        </div>
      </div>
    </Page>
  );
}

type T = Translate<"wsSettings">;

async function ProfileTab({ ws, t }: { ws: ReadyWorkspace; t: T }) {
  const profile = await loadProfile();
  const p = profile.status === "ok" ? profile.data : null;
  const v = ws.partner.verificationStatus;
  const status = v === "verified" ? t("verifVerified") : v === "review" ? t("verifReview") : v === "rejected" ? t("verifRejected") : t("verifNeeded");
  return (
    <>
      {ws.role !== "member" ? (
        <Link
          href="/workspace/verification"
          className={cn("flex flex-wrap items-center gap-4 rounded-card px-6 py-5 text-ink no-underline hover:text-ink", v === "verified" ? "bg-success-soft" : "bg-warning-soft")}
        >
          <span aria-hidden className={cn("flex size-12 shrink-0 items-center justify-center rounded-tile bg-surface text-[22px] font-extrabold", v === "verified" ? "text-success" : "text-warning")}>
            {v === "verified" ? "✓" : "!"}
          </span>
          <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
            <b className="text-[17px]">{t("verifTitle", { status })}</b>
            <span className="text-sm text-muted">{t("verifSub", { name: ws.partner.name })}</span>
          </span>
          <span className="flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-surface px-[18px] text-sm font-extrabold">{t("verifCta")}</span>
        </Link>
      ) : null}
      <ProfileForm
        loadFailed={profile.status !== "ok"}
        initial={{
          displayName: p?.displayName ?? ws.user.displayName,
          email: p?.email ?? ws.user.email,
          phone: p?.phone ?? "",
          occupation: p?.occupation ?? "",
          avatarUrl: p?.avatarUrl ?? ws.user.avatarUrl,
        }}
      />
    </>
  );
}

async function PartnersTab({ ws, t }: { ws: ReadyWorkspace; t: T }) {
  const tw = await getT("ws");
  const rows: PartnerRow[] = ws.memberships.map((m) => ({
    organizerId: m.organizerId,
    name: m.name,
    logoUrl: m.logoUrl,
    sub: profileSub(m, tw),
    isOwner: m.role === "owner",
    current: m.organizerId === ws.partner.id,
  }));
  return (
    <Card padding="lg">
      <CardHeader title={t("tabPartners")} sub={t("partnersIntro")} />
      <PartnersList rows={rows} />
      <ButtonLink href="/onboarding?new=1" className="self-start">{t("addProfile")}</ButtonLink>
    </Card>
  );
}

async function NotificationsTab({ ws, t }: { ws: ReadyWorkspace; t: T }) {
  const prefs = await loadNotificationPrefs(ws.paymentsEnabled);
  return (
    <Card padding="lg">
      <CardHeader title={t("tabNotifications")} sub={t("notifIntro", { name: ws.partner.name })} />
      {prefs.status === "ok" ? (
        <NotificationsForm initial={prefs.data} />
      ) : (
        <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{prefs.status === "forbidden" ? t("notifNoAccess") : prefs.status === "missing" ? t("notifUnavailable") : t("err_generic")}</p>
      )}
    </Card>
  );
}
