import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { ArrowRight, Plus } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatDate } from "@/i18n/format";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { EmptyState, Notice } from "@/ui/States";
import { AuthHeader } from "@/features/onboarding/auth/AuthHeader";
import { loadMyInvitations } from "@/features/onboarding/invitations/data";
import { InviteActions } from "@/features/onboarding/invitations/InviteActions";
import { roleLabel } from "@/features/onboarding/invitations/labels";
import { provisionUser } from "@/features/onboarding/wizard/data";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("onboarding");
  return { title: t("invMeta") };
}

/** Pending team invitations of a user without a partner (spec § F.3, routes 247–249). */
export default async function InvitationsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/login?redirect_url=%2Fonboarding%2Finvitations");
  await provisionUser(await currentUser());

  const [t, locale, r] = await Promise.all([getT("onboarding"), getLocale(), loadMyInvitations()]);
  const items = r.status === "ok" ? r.data : [];

  return (
    <>
      <AuthHeader homeLabel={t("homeAria")} pill={t("pill")} />
      <main className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 pb-20 pt-6 sm:px-8 sm:pt-12">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-extrabold tracking-[0.1em] text-live-ink">{t("invEyebrow")}</span>
          <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[36px]">{t("invTitle")}</h1>
          <p className="m-0 text-[15px] leading-relaxed text-muted sm:text-base">{t("invSub")}</p>
        </div>

        {r.status !== "ok" ? (
          <Notice tone="warning" title={t("invMissing")}>
            {t("invMissingSub")}
          </Notice>
        ) : items.length === 0 ? (
          <EmptyState title={t("invNone")} className="rounded-card bg-surface">
            {t("invNoneSub")}
          </EmptyState>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {items.map((inv) => (
              <li key={inv.id} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-6">
                <div className="flex min-w-0 items-start gap-3.5">
                  <Avatar name={inv.partner.name} src={inv.partner.logoUrl} size={56} shape={inv.partner.partnerType === "venue" ? "square" : "circle"} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <b className="min-w-0 break-words text-lg text-ink">{inv.partner.name}</b>
                      <Badge tone="neutral" size="sm">
                        {inv.partner.partnerType === "venue" ? t("kindVenue") : t("kindOrganizer")}
                      </Badge>
                    </div>
                    {inv.invitedBy?.displayName ? <span className="text-sm text-ink-2">{t("invFrom", { name: inv.invitedBy.displayName })}</span> : null}
                    <span className="text-sm text-muted">
                      {t("invRole", { role: roleLabel(t, inv.role, inv.permissions) })}
                      {inv.expiresAt ? ` · ${t("invExpires", { date: formatDate(inv.expiresAt, "day", locale) })}` : ""}
                    </span>
                  </div>
                </div>
                <InviteActions token={inv.token} partnerName={inv.partner.name} />
              </li>
            ))}
          </ul>
        )}

        <Link
          href="/onboarding?invites=skip"
          className="group flex min-w-0 items-center gap-3.5 rounded-card border-2 border-dashed border-line-strong bg-surface p-5 text-ink no-underline hover:border-brand hover:text-ink sm:p-6"
        >
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-tile bg-brand-soft text-brand-ink">
            <Plus size={22} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <b>{t("createOwn")}</b>
            <span className="text-sm text-muted">{t("createOwnSub")}</span>
          </span>
          <ArrowRight size={20} className="shrink-0 text-muted group-hover:text-brand-ink" aria-hidden />
        </Link>
      </main>
    </>
  );
}
