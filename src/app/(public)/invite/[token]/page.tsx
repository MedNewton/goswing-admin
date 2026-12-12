import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { Mail, ShieldCheck, Smartphone, UserPlus } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatDate } from "@/i18n/format";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { buttonClass } from "@/ui/Button";
import { isToken, loadInvitation } from "@/features/onboarding/invitations/data";
import { InviteActions } from "@/features/onboarding/invitations/InviteActions";
import { roleLabel } from "@/features/onboarding/invitations/labels";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("onboarding");
  return { title: t("tokMeta"), robots: { index: false } };
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 px-4 py-10 sm:px-8 sm:py-16">{children}</div>;
}

/** Team invitation landing (spec § F.3, route 246; accept/decline 248/249). */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t, locale, { userId }] = await Promise.all([getT("onboarding"), getLocale(), auth()]);

  const r = isToken(token) ? await loadInvitation(token, !!userId) : ({ status: "notFound" } as const);

  if (r.status !== "ok" || r.data.status !== "pending") {
    let msg: string = t("tokUnavailable");
    if (r.status === "notFound") msg = t("errNotFound");
    else if (r.status === "error" && r.code === "invitation_expired") msg = t("errExpired");
    else if (r.status === "error" && r.code === "invitation_revoked") msg = t("errRevoked");
    else if (r.status === "error" && r.code === "invitation_not_pending") msg = t("errNotPending");
    else if (r.status === "ok") msg = r.data.status === "expired" ? t("errExpired") : r.data.status === "revoked" ? t("errRevoked") : t("errNotPending");
    return (
      <Shell>
        <section className="flex flex-col items-center gap-3 rounded-card bg-surface px-6 py-10 text-center shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
          <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-warning-soft text-warning">
            <Mail size={26} />
          </span>
          <h1 className="m-0 text-[24px] font-extrabold tracking-[-0.02em] text-ink">{t("tokInvalidTitle")}</h1>
          <p className="m-0 max-w-[420px] leading-relaxed text-muted">{msg}</p>
          <Link href={userId ? "/workspace" : "/"} className={buttonClass("secondary", "md", "mt-2")}>
            {t("tokBackHome")}
          </Link>
        </section>
      </Shell>
    );
  }

  const inv = r.data;
  const back = `/invite/${encodeURIComponent(token)}`;
  const name = inv.invitedBy?.displayName;

  return (
    <Shell>
      <section className="flex flex-col gap-5 rounded-card bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-8">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={inv.partner.name} src={inv.partner.logoUrl} size={64} shape={inv.partner.partnerType === "venue" ? "square" : "circle"} />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-extrabold tracking-[0.1em] text-live-ink">{t("invEyebrow")}</span>
            <Badge tone="neutral" size="sm" className="self-start">
              {inv.partner.partnerType === "venue" ? t("kindVenue") : t("kindOrganizer")}
            </Badge>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 break-words text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">{t("tokTitle", { partner: inv.partner.name })}</h1>
          <p className="m-0 leading-relaxed text-muted">{name ? t("tokSub", { name, partner: inv.partner.name }) : t("tokSubNoName", { partner: inv.partner.name })}</p>
        </div>
        <div className="flex flex-col gap-2.5 rounded-panel bg-bg p-4 text-sm">
          <span className="flex items-center gap-2.5 text-ink">
            <ShieldCheck size={18} className="shrink-0 text-brand-ink" aria-hidden />
            <span className="min-w-0">{t("invRole", { role: roleLabel(t, inv.role, inv.permissions) })}</span>
          </span>
          {inv.maskedRecipient ? (
            <span className="flex items-center gap-2.5 text-ink-2">
              {inv.channel === "sms" ? <Smartphone size={18} className="shrink-0 text-muted" aria-hidden /> : <Mail size={18} className="shrink-0 text-muted" aria-hidden />}
              <span className="min-w-0 break-all">{t("tokSentTo", { recipient: inv.maskedRecipient })}</span>
            </span>
          ) : null}
          {inv.expiresAt ? <span className="pl-[28px] text-muted">{t("invExpires", { date: formatDate(inv.expiresAt, "day", locale) })}</span> : null}
        </div>
        {userId ? (
          <InviteActions token={token} partnerName={inv.partner.name} acceptLabel={t("tokAccept")} afterDecline="onboarding" />
        ) : (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-sm text-muted">{t("tokSignedOutHint")}</p>
            <div className="flex flex-wrap gap-2.5">
              <Link href={`/signup?redirect_url=${encodeURIComponent(back)}`} className={buttonClass("primary", "lg")}>
                <UserPlus size={18} aria-hidden />
                {t("tokSignup")}
              </Link>
              <Link href={`/login?redirect_url=${encodeURIComponent(back)}`} className={buttonClass("secondary", "lg")}>
                {t("tokLogin")}
              </Link>
            </div>
          </div>
        )}
      </section>
    </Shell>
  );
}
