import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { requireWorkspace } from "@/workspace/guards";
import { getLocale, getT } from "@/i18n/server";
import { Badge, type Tone } from "@/ui/Badge";
import { ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import { getPlatformBits } from "@/features/onboarding/platform";
import { loadAgreementMeta, loadVerification } from "@/features/verification/data";
import { defaultDocuments } from "@/features/verification/shared";
import { Documents } from "@/features/verification/Documents";
import { LegalForm } from "@/features/verification/LegalForm";
import { Agreement } from "@/features/verification/Agreement";
import { SubmitBar } from "@/features/verification/SubmitBar";
import type { VStatus } from "@/features/verification/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsVerification");
  return { title: t("meta") };
}

/** Workspace › Verification (design verification, spec § E, routes 234–241). */
export default async function VerificationPage() {
  const ws = await requireWorkspace();
  const [t, locale] = await Promise.all([getT("wsVerification"), getLocale()]);
  const [r, meta, platform] = await Promise.all([loadVerification(), loadAgreementMeta(locale), getPlatformBits()]);

  const kind = ws.partner.partnerType;
  const v = r.status === "ok" ? r.data : null;
  const unavailable = r.status === "missing";
  const status: VStatus = v?.status ?? ws.partner.verificationStatus;
  const locked = v ? v.locked : true;
  const pill: Record<VStatus, [string, Tone]> = {
    needed: [t("stNeeded"), "warning"],
    review: [t("stReview"), "brand"],
    verified: [t("stVerified"), "success"],
    rejected: [t("stRejected"), "danger"],
  };
  const idx = status === "verified" ? 3 : status === "review" ? 1 : 0;
  const days = platform.reviewBusinessDays;
  const track = [
    { label: t("trackDocs"), sub: t("trackDocsSub") },
    { label: t("trackReview"), sub: days ? t("trackReviewDays", { count: days }) : t("trackReviewSoon") },
    { label: t("trackVerified"), sub: t("trackVerifiedSub") },
  ];

  const docs = v?.documents.length ? v.documents : defaultDocuments(kind);
  const missingNames = (v?.missing ?? [])
    .map((m) => {
      if (m === "legal_info") return t("missing_legal_info");
      if (m === "agreement") return t("missing_agreement");
      if (m === "registration") return t(kind === "venue" ? "doc_registration_venue" : "doc_registration_org");
      if (m === "legal_rep_id" || m === "venue_address" || m === "alcohol_licence" || m === "past_events") return t(`doc_${m}`);
      return null;
    })
    .filter((x): x is string => !!x);
  const note =
    status === "review"
      ? t("footReview")
      : status === "verified"
        ? t("footVerified")
        : v?.canSubmit
          ? t("footReady")
          : missingNames.length
            ? `${t("footNotReady")} ${t("footMissing", { items: missingNames.join(", ") })}`
            : t("footNotReady");
  const rejectedDocs = docs.filter((d) => d.state === "rejected");

  return (
    <Page width="narrow">
      <Link href="/workspace" className="self-start text-sm font-extrabold text-muted no-underline hover:text-ink">
        {t("back")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 max-w-[640px] flex-col gap-1.5">
          <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[34px]">{t("title")}</h1>
          <p className="m-0 text-sm leading-relaxed text-muted">{t("sub", { kind: kind === "venue" ? t("kindVenue") : t("kindOrg") })}</p>
        </div>
        <Badge tone={pill[status][1]} className="h-9 px-4 text-sm">
          {pill[status][0]}
        </Badge>
      </div>

      <ol aria-label={t("trackAria")} className="m-0 grid list-none gap-3 rounded-card bg-surface p-5 sm:grid-cols-3 sm:gap-2 sm:p-6">
        {track.map((s, i) => {
          const done = i < idx;
          const cur = i === idx && status !== "verified";
          return (
            <li key={s.label} className="flex min-w-0 items-center gap-3" aria-current={cur ? "step" : undefined}>
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold", done ? "bg-success text-white" : cur ? "bg-brand text-white" : "bg-surface-3 text-subtle")}>
                {done ? <Check size={16} aria-hidden /> : cur && i === 1 ? <Clock size={16} aria-hidden /> : i + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <b className="text-sm text-ink">{s.label}</b>
                <span className="text-[13px] text-muted">{s.sub}</span>
              </span>
              {i < 2 ? <span aria-hidden className={cn("ml-1 hidden h-[3px] flex-1 rounded-full sm:block", done ? "bg-success" : "bg-surface-3")} /> : null}
            </li>
          );
        })}
      </ol>

      {unavailable ? (
        <Notice tone="info" title={t("unavailableTitle")} actions={<ButtonLink href="/workspace/help" size="sm" variant="secondary">{t("contactSupport")}</ButtonLink>}>
          {t("unavailableBody")}
        </Notice>
      ) : null}
      {r.status !== "ok" && !unavailable ? <Notice tone="danger">{t("loadError")}</Notice> : null}

      {status === "rejected" ? (
        <Notice tone="danger" title={v?.message ?? t("rejectedTitle")}>
          {rejectedDocs.length
            ? rejectedDocs.map((d) => (
                <span key={`${d.type}-${d.venueId ?? ""}`} className="block">
                  <b>{d.type === "registration" ? t(kind === "venue" ? "doc_registration_venue" : "doc_registration_org") : t(`doc_${d.type}`)}</b>
                  {d.rejectionReason ? `: ${d.rejectionReason}` : ""}
                </span>
              ))
            : t("rejectedBody")}
        </Notice>
      ) : null}
      {status === "verified" ? (
        <Notice tone="success" title={t("verifiedTitle")} actions={<ButtonLink href="/workspace/events/new" size="sm">{t("createEvent")}</ButtonLink>}>
          {t("verifiedBody")}
        </Notice>
      ) : null}
      {status === "review" ? <Notice tone="info">{t("lockedNote")}</Notice> : null}

      <Documents docs={docs} kind={kind} disabled={!v || locked} />
      <LegalForm initial={v?.legalInfo ?? null} kind={kind} disabled={!v || locked} timeZone={ws.partner.timezone} />
      <Agreement
        meta={meta}
        agreement={v?.agreement ?? null}
        legalName={v?.legalInfo?.legalName ?? null}
        signerDefault={ws.user.displayName}
        role={ws.role}
        unavailable={!v}
        timeZone={ws.partner.timezone}
      />
      <SubmitBar status={status} canSubmit={!!v && v.canSubmit && !locked && (status === "needed" || status === "rejected")} note={note} />
    </Page>
  );
}
