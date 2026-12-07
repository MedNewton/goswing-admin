"use client";

import Link from "next/link";
import { AlertTriangle, Check, CircleCheckBig, PartyPopper } from "lucide-react";
import { useT } from "@/i18n/client";
import { Badge, type Tone } from "@/ui/Badge";
import { buttonClass } from "@/ui/Button";
import { cn } from "@/ui/cn";
import { LEGAL_PARTNER_URL, LEGAL_PRIVACY_URL } from "../links";
import { validateStep, type Step, type WizardState } from "./model";
import { Section } from "./parts";
import type { MusicTag } from "./StepPage";

/** Step 5 · summary of each step + legal consent. */
export function StepReview({ s, tags, consent, onConsent, consentError, go }: { s: WizardState; tags: MusicTag[]; consent: boolean; onConsent: (v: boolean) => void; consentError: boolean; go: (n: Step) => void }) {
  const t = useT("onboarding");
  const venue = s.kind === "venue";
  const dot = " · ";
  const tagLabels = s.musicTagIds.map((id) => tags.find((x) => x.id === id)?.label).filter(Boolean);
  const openDays = s.hours.filter((h) => h.on).length;

  const page = [s.name.trim(), s.logoUrl ? t("rvLogo") : "", s.coverUrl ? t("rvCover") : "", s.gallery.length ? t("rvPhotos", { count: s.gallery.length }) : "", tagLabels.slice(0, 3).join(", ")].filter(Boolean).join(dot);
  const details = venue
    ? [s.venueType ? t(`vt.${s.venueType}`) : "", [s.postalCode, s.city].filter((x) => x.trim()).join(" "), t("rvOpenDays", { count: openDays }), t(`age_${s.minAge}`)].filter(Boolean).join(dot)
    : [t(`ot.${s.organizerType}`), s.homeCity.trim(), t("rvVenues", { count: s.preferredVenues.length })].filter(Boolean).join(dot);

  const rows: { n: Step; title: string; detail: string }[] = [
    { n: 1, title: t("rvKind"), detail: venue ? t("rvKindVenue") : t("rvKindOrg") },
    { n: 2, title: t("rvProfile"), detail: [s.displayName.trim(), s.occupation.trim(), t("rvWsLang", { lang: s.language === "en" ? t("langEn") : t("langFr") })].filter(Boolean).join(dot) },
    { n: 3, title: venue ? t("rvPageVenue") : t("rvPageOrg"), detail: page },
    { n: 4, title: venue ? t("rvDetailsVenue") : t("rvDetailsOrg"), detail: details },
  ];

  return (
    <Section icon={<CircleCheckBig size={22} />} eyebrow={t("reviewEyebrow")} title={t("reviewTitle")} sub={t("reviewSub")}>
      <div className="flex flex-col divide-y divide-line-soft">
        {rows.map((r) => {
          const ok = validateStep(s, r.n).length === 0;
          return (
            <div key={r.n} className="flex min-w-0 items-center gap-3.5 py-3">
              <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", ok ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}>
                {ok ? <Check size={16} /> : <AlertTriangle size={16} />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <b className="text-ink">{r.title}</b>
                <span className={cn("break-words text-sm", ok ? "text-muted" : "font-bold text-warning")}>{ok ? r.detail || "—" : t("rvMissing")}</span>
              </div>
              <button type="button" onClick={() => go(r.n)} className="h-9 shrink-0 rounded-full border-[1.5px] border-line bg-surface px-3.5 text-[13px] font-extrabold text-ink hover:border-line-strong">
                {t("edit")}
              </button>
            </div>
          );
        })}
      </div>
      <label className={cn("flex items-start gap-3 rounded-tile p-3.5 text-sm leading-relaxed", consentError ? "bg-danger-soft" : "bg-bg")}>
        <input type="checkbox" checked={consent} onChange={(e) => onConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand" aria-invalid={consentError || undefined} />
        <span>
          {t("consentA", { kind: venue ? t("consentKindVenue") : t("consentKindOrg") })}{" "}
          <Link href={LEGAL_PARTNER_URL} target="_blank" className="font-extrabold">
            {t("partnerAgreement")}
          </Link>{" "}
          {t("consentB")}{" "}
          <Link href={LEGAL_PRIVACY_URL} target="_blank" className="font-extrabold">
            {t("privacy")}
          </Link>
          .
        </span>
      </label>
      {consentError ? (
        <p role="alert" className="m-0 -mt-2 text-xs font-bold text-danger">
          {t("consentRequired")}
        </p>
      ) : null}
      <div className="rounded-[18px] bg-brand-soft px-4 py-3.5 text-sm leading-relaxed text-brand-ink">
        <b>{t("nextUp")}</b> {t("nextUpBody")}
      </div>
    </Section>
  );
}

/** After route 65: welcome + what's next. */
export function DoneCard({ kind, reviewDays }: { kind: "venue" | "organizer"; reviewDays: number | null }) {
  const t = useT("onboarding");
  const steps: { title: string; sub: string; pill: string; tone: Tone }[] = [
    { title: t("doneStep1"), sub: t("doneStep1Sub"), pill: t("required"), tone: "warning" },
    { title: t("doneStep2"), sub: t("doneStep2Sub"), pill: t("comingSoon"), tone: "neutral" },
    { title: t("doneStep3"), sub: t("doneStep3Sub"), pill: t("optionalPill"), tone: "brand" },
  ];
  return (
    <section className="flex flex-col items-center gap-4 rounded-card bg-surface px-5 py-8 text-center shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:px-10 sm:py-10">
      <span aria-hidden className="flex size-[72px] items-center justify-center rounded-full bg-success-soft text-success">
        <PartyPopper size={32} />
      </span>
      <h2 className="m-0 text-[24px] font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]">{t("doneHeading")}</h2>
      <p className="m-0 max-w-[560px] leading-relaxed text-muted">
        {t("doneBody", { kind: kind === "venue" ? t("consentKindVenue") : t("consentKindOrg") })}
        {reviewDays ? ` ${t("doneReview", { count: reviewDays })}` : ""}
      </p>
      <div className="flex w-full max-w-[600px] flex-col gap-2.5 text-left">
        {steps.map((st, i) => (
          <div key={st.title} className="flex min-w-0 items-center gap-3.5 rounded-tile bg-bg p-3.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-extrabold text-white">{i + 1}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-ink">{st.title}</b>
              <span className="text-sm text-muted">{st.sub}</span>
            </span>
            <Badge tone={st.tone} size="sm" className="hidden sm:inline-flex">
              {st.pill}
            </Badge>
          </div>
        ))}
      </div>
      <Link href="/workspace" className={buttonClass("primary", "lg", "mt-2 px-7")}>
        {t("goWorkspace")}
      </Link>
    </section>
  );
}
