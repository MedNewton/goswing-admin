"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatMoney, formatNumber } from "@/i18n/format";
import { ButtonLink, cn } from "@/ui";
import { Icon } from "@/site/icons";

type PKey = Parameters<ReturnType<typeof useT<"partners">>>[0];

const EARLY = 1200;
const GA = 1800;
const SHARE_LINK = "gooswing.com/e/deep-house-session";

/**
 * Create-an-event walkthrough (design create-event-marketing): a five-step
 * demo with a live preview. Nothing is saved; it ends on the sign-up CTA.
 */
export function CreateEventDemo() {
  const t = useT("partners");
  const locale = useLocale();
  const [step, setStep] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const k = (key: string) => t(key as PKey);
  const eur = (c: number) => formatMoney(c, "EUR", locale);
  const num = (v: number) => formatNumber(v, locale);

  const rows: [string, string][][] = [
    [
      [k("ce_s1_k1"), "Deep House Session"],
      [k("ce_s1_k2"), k("ce_s1_v2")],
      [k("ce_s1_k3"), "Collectif Minuit"],
      [k("ce_s1_k4"), k("ce_s1_v4")],
    ],
    [
      [k("ce_s2_k1"), t("ce_s2_v1", { price: eur(EARLY), qty: num(100) })],
      [k("ce_s2_k2"), t("ce_s2_v2", { price: eur(GA), qty: num(300) })],
      [k("ce_s2_k3"), k("ce_s2_v3")],
      [k("ce_s2_k4"), k("ce_s2_v4")],
    ],
    [
      [k("ce_s3_k1"), k("ce_s3_v1")],
      [k("ce_s3_k2"), k("ce_s3_v2")],
      [k("ce_s3_k3"), k("ce_s3_v3")],
      [k("ce_s3_k4"), k("ce_s3_v4")],
    ],
    [
      [k("ce_s4_k1"), "Sami, Léa"],
      [k("ce_s4_k2"), "DJ Nour"],
      [k("ce_s4_k3"), k("ce_s4_v3")],
      [k("ce_s4_k4"), t("ce_s4_v4", { qty: num(400) })],
    ],
    [
      [k("ce_s5_k1"), k("ce_s5_v1")],
      [k("ce_s5_k2"), k("ce_s5_v2")],
      [k("ce_s5_k3"), SHARE_LINK],
      [k("ce_s5_k4"), k("ce_s5_v4")],
    ],
  ];
  const last = rows.length - 1;
  const n = step + 1;

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % rows.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + rows.length) % rows.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next < 0) return;
    e.preventDefault();
    setStep(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-4 sm:p-7">
        <div role="tablist" aria-label={t("ce_stepsAria")} className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {rows.map((_, i) => {
            const active = i === step;
            return (
              <button
                key={i}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${i}`}
                aria-selected={active}
                aria-controls={`${baseId}-panel`}
                tabIndex={active ? 0 : -1}
                onClick={() => setStep(i)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-extrabold",
                  active ? "bg-ink text-white" : i < step ? "bg-live-soft text-live-ink" : "bg-bg text-ink-2 hover:bg-surface-2",
                )}
              >
                <span aria-hidden className={cn("flex size-5 items-center justify-center rounded-full text-[11px]", active ? "bg-white/20" : "bg-surface")}>
                  {i < step ? <Icon name="check" size={12} strokeWidth={3} /> : i + 1}
                </span>
                {k(`ce_s${i + 1}`)}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${step}`} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h3 className="m-0 text-[22px] font-extrabold tracking-[-0.02em]">{k(`ce_s${n}_title`)}</h3>
            <p className="m-0 leading-relaxed text-muted">{k(`ce_s${n}_text`)}</p>
          </div>
          <dl className="m-0 grid gap-2 sm:grid-cols-2">
            {(rows[step] ?? []).map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-field bg-bg px-4 py-3">
                <dt className="text-xs font-extrabold uppercase tracking-[0.06em] text-muted">{label}</dt>
                <dd className="m-0 mt-1 break-words font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="m-0 flex items-start gap-2 text-sm leading-snug text-ink-2">
            <Icon name="info" size={16} className="mt-0.5 shrink-0 text-brand" />
            {step === last ? t("ce_demoNote") : k(`ce_s${n}_note`)}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="h-11 rounded-full px-4 text-sm font-extrabold text-ink-2 hover:bg-surface-2 disabled:invisible"
            >
              {t("ce_back")}
            </button>
            {step < last ? (
              <button type="button" onClick={() => setStep((s) => Math.min(last, s + 1))} className="flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-extrabold text-white hover:bg-ink-2">
                {t("ce_next")}
                <Icon name="arrowRight" size={16} />
              </button>
            ) : (
              <ButtonLink href="/signup">{t("ce_publish")}</ButtonLink>
            )}
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <p className="m-0 text-sm font-extrabold uppercase tracking-[0.08em] text-muted">{t("ce_previewLabel")}</p>
        <div role="img" aria-label={t("ce_previewAria")} className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[32px] border-[6px] border-night bg-surface shadow-[0_24px_60px_rgba(20,18,31,0.2)]">
          <div className="art-stripes relative h-40 bg-night">
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-extrabold text-ink">{t("ce_clubNight")}</span>
          </div>
          <div className="flex flex-col gap-3 p-4">
            <div>
              <p className="m-0 text-xs font-extrabold text-live-ink">{t("ce_previewDate")}</p>
              <p className="m-0 mt-1 text-xl font-extrabold leading-tight">Deep House Session</p>
              <p className="m-0 mt-1 flex items-center gap-1 text-sm text-muted">
                <Icon name="pin" size={14} className="shrink-0" />
                <span className="truncate">Studio Neuf · Collectif Minuit</span>
              </p>
            </div>
            <span className={cn("w-fit rounded-full bg-brand-soft px-2.5 py-1 text-xs font-extrabold text-brand-ink transition-opacity", step < 2 && "opacity-40")}>
              {t("ce_suggestVote")}
            </span>
            <ul className={cn("m-0 flex list-none flex-col gap-2 p-0 transition-opacity", step < 1 && "opacity-40")}>
              {[
                [t("ce_earlyBird"), eur(EARLY)],
                [t("ce_ga"), eur(GA)],
              ].map(([label, price]) => (
                <li key={label} className="flex items-center justify-between gap-3 rounded-tile bg-bg px-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-bold">{label}</span>
                  <span className="shrink-0 font-extrabold">{price}</span>
                </li>
              ))}
            </ul>
            <span className="flex h-11 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">{t("ce_book")}</span>
            {step === last ? (
              <p className="m-0 flex items-center gap-1.5 break-all text-xs font-bold text-muted">
                <Icon name="link" size={14} className="shrink-0" />
                {SHARE_LINK}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
