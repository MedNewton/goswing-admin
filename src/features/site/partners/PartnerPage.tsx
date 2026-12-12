import Link from "next/link";
import type { ReactNode } from "react";
import { getLocale, getT, type T } from "@/i18n/server";
import { formatNumber } from "@/i18n/format";
import { ButtonLink, Card, cn } from "@/ui";
import { Icon, type IconName } from "@/site/icons";
import { isSignedIn } from "@/site/Header";

export type Audience = "venues" | "organizers";
type PKey = Parameters<T<"partners">>[0];

const FEATURE_ICONS: Record<Audience, IconName[]> = {
  venues: ["ticket", "scan", "music", "home", "team", "chart"],
  organizers: ["ticket", "pin", "music", "scan", "bell", "chart"],
};

/**
 * Partner marketing page (design partner-page-template), shared by
 * /for-venues and /for-organizers. Payments are in test mode, so pricing,
 * payouts and card payment are "coming soon"; Line-up and Community are not shown.
 */
export async function PartnerPage({ audience }: { audience: Audience }) {
  const [t, locale, signedIn] = await Promise.all([getT("partners"), getLocale(), isSignedIn()]);
  const p = audience === "venues" ? "v_" : "o_";
  const a = (k: string) => t(`${p}${k}` as PKey);
  const type = audience === "venues" ? "venue" : "organizer";
  const signupHref = `/signup?type=${type}`;
  const salesHref = `/talk-to-sales?type=${type}`;
  const n = (v: number) => formatNumber(v, locale);

  const features = FEATURE_ICONS[audience].map((icon, i) => ({ icon, title: a(`f${i + 1}_title`), text: a(`f${i + 1}_text`) }));
  const madeFor = [1, 2, 3, 4, 5].map((i) => a(`made${i}`));
  const faqs = [
    { q: t("faq1_q"), a: t("faq1_a") },
    { q: a("faq2_q"), a: a("faq2_a") },
    { q: t("faq3_q"), a: t("faq3_a") },
    { q: t("faq4_q"), a: t("faq4_a") },
    { q: t("faq5_q"), a: t("faq5_a") },
  ];

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-14 px-4 pb-20 pt-6 sm:px-8 sm:pt-8 lg:gap-20">
      {/* Partner type tabs */}
      <nav aria-label={t("tabsAria")} className="flex">
        <ul className="m-0 flex list-none gap-1 rounded-full bg-surface p-1 shadow-[0_2px_10px_rgba(20,18,31,0.06)]">
          {(["venues", "organizers"] as const).map((key) => {
            const active = key === audience;
            return (
              <li key={key}>
                <Link
                  href={key === "venues" ? "/for-venues" : "/for-organizers"}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-extrabold no-underline",
                    active ? "bg-ink text-white hover:text-white" : "text-ink-2 hover:bg-bg hover:text-ink",
                  )}
                >
                  {key === "venues" ? t("tabVenues") : t("tabOrganizers")}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{a("eyebrow")}</span>
          <h1 className="m-0 text-[38px] font-extrabold leading-[1.02] tracking-[-0.04em] text-balance sm:text-[52px] lg:text-[60px]">{a("headline")}</h1>
          <p className="m-0 max-w-[560px] text-base leading-[1.7] text-muted sm:text-lg">{a("sub")}</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={signupHref} size="lg">{t("becomePartner")}</ButtonLink>
            <ButtonLink href={salesHref} size="lg" variant="secondary">{t("talkToSales")}</ButtonLink>
          </div>
          <p className="m-0 flex items-center gap-2 text-sm font-bold text-muted">
            <Icon name="check" size={16} className="shrink-0 text-live" />
            {t("freeToJoin")}
          </p>
        </div>
        <WorkspacePreview t={t} typeLabel={a("previewType")} n={n} />
      </section>

      {/* Made for */}
      <section aria-labelledby="made-for" className="flex flex-col gap-3">
        <h2 id="made-for" className="m-0 text-sm font-extrabold uppercase tracking-[0.08em] text-muted">{t("madeFor")}</h2>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {madeFor.map((m) => (
            <li key={m} className="rounded-full bg-surface px-4 py-2 text-sm font-extrabold">{m}</li>
          ))}
        </ul>
      </section>

      {/* Features */}
      <section className="flex flex-col gap-6">
        <SectionTitle eyebrow={t("featuresEyebrow")} title={t("featuresTitle")} />
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <li key={f.title}>
              <Card className="h-full gap-2.5">
                <span className="flex size-11 items-center justify-center rounded-tile bg-brand-soft text-brand-ink">
                  <Icon name={f.icon} size={22} />
                </span>
                <h3 className="m-0 text-lg font-extrabold">{f.title}</h3>
                <p className="m-0 leading-relaxed text-muted">{f.text}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* Deep dives */}
      <div className="flex flex-col gap-6">
        <Dive
          chip={t("d1_chip")}
          title={t("d1_title")}
          text={t("d1_text")}
          points={[t("d1_p1"), t("d1_p2"), t("d1_p3")]}
          mockTitle={t("d1_mock")}
          rows={[
            { label: t("d1_r1"), value: t("d1_r1v"), tone: "live" },
            { label: t("d1_r2"), value: t("d1_r2v") },
            { label: t("d1_r3"), value: t("d1_r3v"), tone: "danger" },
            { label: t("d1_r4"), value: n(86) },
          ]}
        />
        <Dive
          reverse
          chip={t("d2_chip")}
          title={t("d2_title")}
          text={t("d2_text")}
          points={[t("d2_p1"), t("d2_p2"), t("d2_p3")]}
          mockTitle={t("d2_mock")}
          rows={[
            { label: "Daft Punk · One More Time", value: `${n(142)} ♥`, tone: "brand" },
            { label: "Fred again.. · Delilah", value: `${n(98)} ♥` },
            { label: "Bicep · Glue", value: t("d2_r3v"), tone: "live" },
            { label: t("d2_r4"), value: n(23) },
          ]}
        />
        <Dive
          chip={t("d3_chip")}
          title={a("d3_title")}
          text={t("d3_text")}
          points={[t("d3_p1"), t("d3_p2"), t("d3_p3")]}
          mockTitle={t("d3_mock")}
          rows={[
            { label: t("d3_r1"), value: `+${n(184)}`, tone: "live" },
            { label: t("d3_r2"), value: n(3), tone: "brand" },
            { label: t("d3_r3"), value: n(6) },
            { label: t("d3_r4"), value: n(1240) },
          ]}
        />
      </div>

      {/* Team / hosting */}
      <section className="grid gap-6 rounded-card bg-night p-6 text-white sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div className="flex min-w-0 flex-col gap-3">
          <span className="text-[13px] font-extrabold tracking-[0.08em] text-brand-tint">{a("ruleEyebrow")}</span>
          <h2 className="m-0 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[36px]">{a("ruleTitle")}</h2>
          <p className="m-0 leading-relaxed text-white/75">{a("ruleText")}</p>
        </div>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {([
            ["scan", t("role1"), t("role1Text")],
            ["music", t("role2"), t("role2Text")],
            ["team", t("role3"), t("role3Text")],
          ] as const).map(([icon, title, text]) => (
            <li key={title} className="flex min-w-0 gap-3 rounded-panel bg-white/10 p-4 xl:flex-col">
              <Icon name={icon} size={22} className="shrink-0 text-brand-tint" />
              <div className="min-w-0">
                <p className="m-0 font-extrabold">{title}</p>
                <p className="m-0 text-sm leading-snug text-white/70">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Steps */}
      <section className="flex flex-col gap-6">
        <SectionTitle title={t("stepsTitle")} />
        <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
          {[
            [t("step1"), a("step1Text")],
            [t("step2"), t("step2Text")],
            [t("step3"), t("step3Text")],
          ].map(([title, text], i) => (
            <li key={title}>
              <Card className="h-full gap-2">
                <span className="flex size-9 items-center justify-center rounded-full bg-ink text-sm font-extrabold text-white" aria-hidden>
                  {i + 1}
                </span>
                <h3 className="m-0 text-lg font-extrabold">{title}</h3>
                <p className="m-0 leading-relaxed text-muted">{text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing */}
      <section className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <SectionTitle eyebrow={t("pricingEyebrow")} title={t("pricingTitle")} />
          <p className="m-0 leading-relaxed text-muted">{t("pricingText")}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            <ButtonLink href={salesHref} variant="dark">{t("talkToSales")}</ButtonLink>
            {audience === "venues" ? (
              <ButtonLink href={salesHref} variant="ghost">{t("getQuote")}</ButtonLink>
            ) : null}
          </div>
        </div>
        <Card padding="lg" className="gap-3">
          <h3 className="m-0 text-lg font-extrabold">{t("included")}</h3>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {[t("inc1"), t("inc2"), t("inc3"), t("inc4"), t("inc5")].map((x) => (
              <li key={x} className="flex items-start gap-2.5 leading-snug">
                <Icon name="check" size={18} className="mt-0.5 shrink-0 text-live" />
                {x}
              </li>
            ))}
          </ul>
        </Card>
      </section>

      {/* FAQ */}
      <section className="flex flex-col gap-4">
        <SectionTitle title={t("faqTitle")} />
        <div className="flex flex-col gap-2.5">
          {faqs.map((f) => (
            <details key={f.q} className="group rounded-panel bg-surface px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-extrabold">
                <span className="min-w-0">{f.q}</span>
                <Icon name="chevronDown" size={18} className="shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="m-0 mt-3 leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Sign-up CTA */}
      <section className="grid gap-6 rounded-card bg-brand-soft p-6 sm:p-10 lg:grid-cols-[1fr_minmax(0,420px)] lg:items-center">
        <div className="flex min-w-0 flex-col gap-3">
          <h2 className="m-0 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[36px]">{a("ctaTitle")}</h2>
          <p className="m-0 leading-relaxed text-ink-2">{a("ctaText")}</p>
        </div>
        <Card className="gap-3">
          <ButtonLink href={signupHref} size="lg" className="w-full">{t("becomePartner")}</ButtonLink>
          <p className="m-0 text-center text-sm text-muted">{t("or")}</p>
          <form action="/signup" method="get" className="flex flex-col gap-2.5">
            <input type="hidden" name="type" value={type} />
            <label htmlFor="cta-email" className="text-sm font-extrabold">{t("workEmail")}</label>
            <input
              id="cta-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder={t("emailPh")}
              className="h-12 w-full min-w-0 rounded-input border-[1.5px] border-line bg-surface px-4 text-base outline-none focus:border-brand"
            />
            <button type="submit" className="h-12 rounded-full bg-ink px-5 text-sm font-extrabold text-white hover:bg-ink-2">
              {t("continueEmail")}
            </button>
          </form>
          <p className="m-0 text-center text-[13px] text-muted">{t("freeToCreate")}</p>
          <p className="m-0 text-center text-sm">
            {signedIn ? (
              <Link href="/workspace" className="font-extrabold">{t("openWorkspace")}</Link>
            ) : (
              <>
                {t("alreadyPartner")}{" "}
                <Link href="/login" className="font-extrabold">{t("logInWorkspace")}</Link>
              </>
            )}
          </p>
        </Card>
      </section>
    </div>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="flex flex-col gap-2">
      {eyebrow ? <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{eyebrow}</span> : null}
      <h2 className="m-0 max-w-[820px] text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[38px]">{title}</h2>
    </div>
  );
}

type Row = { label: string; value: string; tone?: "live" | "brand" | "danger" };

function Dive({ chip, title, text, points, mockTitle, rows, reverse }: { chip: string; title: string; text: string; points: string[]; mockTitle: string; rows: Row[]; reverse?: boolean }) {
  return (
    <section className="grid items-center gap-6 rounded-card bg-surface p-6 sm:p-10 lg:grid-cols-2 lg:gap-12">
      <div className={cn("flex min-w-0 flex-col gap-3", reverse && "lg:order-2")}>
        <span className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-extrabold tracking-[0.08em] text-brand-ink">{chip}</span>
        <h2 className="m-0 text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[34px]">{title}</h2>
        <p className="m-0 leading-relaxed text-muted">{text}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {points.map((pt) => (
            <li key={pt} className="flex items-start gap-2.5 leading-snug">
              <Icon name="check" size={18} className="mt-0.5 shrink-0 text-live" />
              {pt}
            </li>
          ))}
        </ul>
      </div>
      <MockPanel title={mockTitle} rows={rows} />
    </section>
  );
}

function MockPanel({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div aria-hidden className="min-w-0 rounded-panel bg-bg p-4 sm:p-5">
      <p className="m-0 mb-3 text-xs font-extrabold uppercase tracking-[0.08em] text-muted">{title}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 rounded-tile bg-surface px-4 py-3 text-sm">
            <span className="min-w-0 truncate font-bold">{r.label}</span>
            <ToneValue tone={r.tone}>{r.value}</ToneValue>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ToneValue({ tone, children }: { tone?: Row["tone"]; children: ReactNode }) {
  return (
    <span
      className={cn(
        "shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold",
        tone === "live" && "bg-live-soft text-live-ink",
        tone === "brand" && "bg-brand-soft text-brand-ink",
        tone === "danger" && "bg-danger-soft text-danger",
        !tone && "bg-bg text-ink-2",
      )}
    >
      {children}
    </span>
  );
}

function WorkspacePreview({ t, typeLabel, n }: { t: T<"partners">; typeLabel: string; n: (v: number) => string }) {
  const kpis = [
    { label: t("kpiSold"), value: n(412) },
    { label: t("kpiChecked"), value: n(268) },
    { label: t("kpiSongs"), value: n(57) },
  ];
  return (
    <div role="img" aria-label={t("previewAria")} className="min-w-0 rounded-card bg-night p-4 text-white shadow-[0_24px_60px_rgba(20,18,31,0.25)] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <span className="size-2.5 shrink-0 rounded-full bg-live" />
          <span className="truncate text-sm font-extrabold">{t("previewTonight", { event: "Deep House Session" })}</span>
        </span>
        <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-white/80">{typeLabel}</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="min-w-0 rounded-tile bg-white/10 p-3">
            <p className="m-0 text-[22px] font-extrabold leading-none sm:text-[28px]">{k.value}</p>
            <p className="m-0 mt-1.5 text-[11px] font-bold leading-tight text-white/70 sm:text-xs">{k.label}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex h-20 items-end gap-1.5 rounded-tile bg-white/5 p-3" aria-hidden>
        {[30, 45, 38, 60, 72, 90, 84, 66, 52, 40, 28, 18].map((h, i) => (
          <span key={i} className="flex-1 rounded-t-sm bg-brand-tint/80" style={{ height: `${h}%` }} />
        ))}
      </div>
      <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {[
          { label: t("previewGuest1"), value: t("checkedIn"), live: true },
          { label: t("previewGuest2"), value: t("expected"), live: false },
        ].map((g) => (
          <li key={g.label} className="flex items-center justify-between gap-3 rounded-tile bg-white/10 px-3 py-2.5 text-sm">
            <span className="min-w-0 truncate">{g.label}</span>
            <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold", g.live ? "bg-live text-night" : "bg-white/15 text-white")}>{g.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
