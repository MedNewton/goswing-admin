"use client";

import { Lightbulb } from "lucide-react";
import { useT } from "@/i18n/client";
import { initials } from "@/ui/Avatar";
import { cn } from "@/ui/cn";
import { DAYS, type Step, type WizardState } from "./model";
import { bgImage } from "./parts";
import type { MusicTag } from "./StepPage";

/** Right column: how guests will see the page, updated as the form changes. */
export function Preview({ s, step, tags }: { s: WizardState; step: Step; tags: MusicTag[] }) {
  const t = useT("onboarding");
  const venue = s.kind === "venue";
  const name = s.name.trim() || (venue ? t("yourVenueName") : t("yourOrgName"));
  const city = (venue ? s.city : s.homeCity).trim() || t("city_");
  const meta = venue
    ? [s.venueType ? t(`vt.${s.venueType}`) : t("venueType"), "€".repeat(s.priceLevel), city]
    : [t("organizer"), t(`ot.${s.organizerType}`), city];
  const openDays = DAYS.filter((d) => s.hours[d]?.on);
  const status = openDays.length ? t("openDays", { days: openDays.map((d) => t(`dayShort${d}` as "dayShort0")).join(", ") }) + ` · ${t(`age_${s.minAge}`)}` : t("noHours");
  const chips = [
    ...s.musicTagIds
      .map((id) => tags.find((x) => x.id === id)?.label)
      .filter((x): x is string => !!x)
      .slice(0, 3)
      .map((label) => ({ label, cls: "bg-brand-soft text-brand-ink" })),
    ...(venue && step >= 4 && s.dressCode !== "none" ? [{ label: t(`dress_${s.dressCode}`), cls: "bg-warning-soft text-warning" }] : []),
  ];
  const tips: Record<Step, string> = { 1: t("tip1"), 2: t("tip2"), 3: t("tip3"), 4: venue ? t("tip4Venue") : t("tip4Org"), 5: t("tip5") };

  return (
    <aside className="flex min-w-0 flex-col gap-3.5 lg:sticky lg:top-6">
      <div className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("previewEyebrow")}</div>
      <div aria-label={t("previewAria")} className="overflow-hidden rounded-card bg-surface shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
        <div className="relative h-[120px] bg-surface-3" style={s.coverUrl ? bgImage(s.coverUrl) : undefined}>
          {!s.coverUrl ? <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold text-subtle">{t("coverPhoto")}</span> : null}
          <span
            aria-hidden
            className={cn(
              "absolute -bottom-7 left-4 flex size-16 items-center justify-center border-4 border-surface text-lg font-extrabold",
              venue ? "rounded-[18px]" : "rounded-full",
              s.logoUrl ? "bg-surface-2" : s.name.trim() ? "bg-gradient-to-br from-brand to-live text-white" : "bg-line-strong text-muted",
            )}
            style={s.logoUrl ? bgImage(s.logoUrl) : undefined}
          >
            {s.logoUrl ? null : s.name.trim() ? initials(s.name) : "?"}
          </span>
        </div>
        <div className="flex flex-col gap-1.5 px-4 pb-4 pt-9">
          <b className="break-words text-lg leading-tight text-ink">{name}</b>
          {s.tagline.trim() ? <span className="break-words text-sm text-ink-2">{s.tagline.trim()}</span> : null}
          <span className="text-[13px] text-muted">{meta.join(" · ")}</span>
          {venue && step >= 4 ? <span className="text-[13px] font-bold text-success">{status}</span> : null}
          {chips.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {chips.map((c) => (
                <span key={c.label} className={cn("inline-flex h-7 max-w-full items-center truncate rounded-full px-2.5 text-xs font-extrabold", c.cls)}>
                  {c.label}
                </span>
              ))}
            </div>
          ) : null}
          <span className="mt-2 flex h-10 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">{t("follow")}</span>
          <div className="mt-2 flex gap-4 border-b border-line-soft text-[13px] font-extrabold">
            <span className="border-b-2 border-ink pb-2 text-ink">{t("tabEvents")}</span>
            <span className="pb-2 text-muted">{t("tabAbout")}</span>
            <span className="pb-2 text-muted">{t("tabPhotos")}</span>
          </div>
          {s.gallery.length > 0 ? (
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {s.gallery.slice(0, 3).map((u, i) => (
                <span key={u + i} className="h-16 rounded-field bg-surface-2" style={bgImage(u)} />
              ))}
            </div>
          ) : (
            <span className="mt-2 rounded-field bg-bg py-4 text-center text-[13px] text-muted">{t("photosHere")}</span>
          )}
        </div>
      </div>
      <div className="flex gap-2.5 rounded-[18px] bg-surface px-4 py-3.5 text-sm leading-relaxed text-ink-2 shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
        <Lightbulb size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden />
        <span>
          <b>{t("tip")}</b> · {tips[step]}
        </span>
      </div>
    </aside>
  );
}
