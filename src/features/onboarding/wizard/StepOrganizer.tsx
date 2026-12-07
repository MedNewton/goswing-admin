"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, MapPinned, Search, Store, X } from "lucide-react";
import { useT } from "@/i18n/client";
import { Input } from "@/ui/Field";
import { MAX_PREFERRED_VENUES, ORGANIZER_TYPES, type VenueRef } from "./model";
import { GroupLabel, Section, SegPick, type StepProps } from "./parts";
import { searchVenuesAction } from "./actions";

/** Step 4 for organizers: how they host + venues they already work with. */
export function StepOrganizer({ s, set, errors }: StepProps) {
  const t = useT("onboarding");
  const opt = t("optional");
  return (
    <>
      <Section icon={<MapPinned size={22} />} eyebrow={t("eventsEyebrow")} title={t("eventsTitle")} sub={t("eventsSub")}>
        <div className="flex flex-col gap-2">
          <GroupLabel label={t("orgType")} />
          <SegPick label={t("orgType")} value={s.organizerType} onChange={(v) => set({ organizerType: v })} options={ORGANIZER_TYPES.map((o) => ({ value: o, label: t(`ot.${o}`) }))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t("homeCity")}
            required
            autoComplete="address-level2"
            maxLength={120}
            placeholder={t("homeCityPh")}
            value={s.homeCity}
            onChange={(e) => set({ homeCity: e.target.value })}
            error={errors.includes("homeCity") ? t("feHomeCity") : undefined}
          />
          <Input
            label={t("perMonth")}
            optional={opt}
            inputMode="numeric"
            maxLength={3}
            placeholder={t("perMonthPh")}
            value={s.eventsPerMonth}
            onChange={(e) => set({ eventsPerMonth: e.target.value.replace(/\D/g, "") })}
            error={errors.includes("eventsPerMonth") ? t("feNumber") : undefined}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { icon: <Store size={20} />, title: t("hostPartner"), sub: t("hostPartnerSub") },
            { icon: <MapPin size={20} />, title: t("hostGoogle"), sub: t("hostGoogleSub") },
          ].map((c) => (
            <div key={c.title} className="flex flex-col gap-1.5 rounded-panel bg-bg p-4">
              <span aria-hidden className="flex size-10 items-center justify-center rounded-field bg-surface text-brand-ink">
                {c.icon}
              </span>
              <b className="text-ink">{c.title}</b>
              <span className="text-sm leading-relaxed text-muted">{c.sub}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section icon={<Store size={22} />} eyebrow={t("venuesEyebrow")} title={t("venuesTitle")} sub={t("venuesSub")}>
        <VenuePicker value={s.preferredVenues} onChange={(v) => set({ preferredVenues: v })} />
      </Section>
    </>
  );
}

function VenuePicker({ value, onChange }: { value: VenueRef[]; onChange: (v: VenueRef[]) => void }) {
  const t = useT("onboarding");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<VenueRef[] | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setItems(null);
      return;
    }
    const id = ++seq.current;
    const timer = setTimeout(() => {
      void searchVenuesAction(query).then((r) => {
        if (id === seq.current) setItems(r);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const full = value.length >= MAX_PREFERRED_VENUES;
  const results = items?.filter((v) => !value.some((x) => x.id === v.id)) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <label className="relative flex items-center">
        <Search size={18} className="pointer-events-none absolute left-3.5 text-muted" aria-hidden />
        <input
          type="search"
          autoComplete="off"
          aria-label={t("venuesPh")}
          placeholder={t("venuesPh")}
          disabled={full}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-12 w-full min-w-0 rounded-input border-[1.5px] border-line bg-surface pl-10 pr-3.5 text-sm text-ink outline-none placeholder:text-subtle focus:border-brand focus:shadow-[var(--shadow-focus)] disabled:bg-bg"
        />
      </label>
      {full ? <p className="m-0 text-[13px] text-muted">{t("venuesMax")}</p> : null}
      {results ? (
        <div role="listbox" aria-label={t("venuesTitle")} className="flex flex-col gap-1 rounded-panel border-[1.5px] border-line bg-surface p-2">
          {results.length === 0 ? <div className="px-3 py-2.5 text-sm text-muted">{t("venuesNone")}</div> : null}
          {results.map((v) => (
            <button
              key={v.id}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => {
                onChange([...value, v].slice(0, MAX_PREFERRED_VENUES));
                setQ("");
              }}
              className="flex min-w-0 items-center gap-2.5 rounded-field border-none bg-transparent px-3 py-2.5 text-left hover:bg-bg"
            >
              <Store size={18} className="shrink-0 text-brand-ink" aria-hidden />
              <b className="min-w-0 truncate text-sm text-ink">{v.name}</b>
              {v.city ? <span className="shrink-0 text-[13px] text-muted">{v.city}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {value.map((v) => (
            <span key={v.id} className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-full bg-brand-soft pl-3.5 pr-1.5 text-[13px] font-extrabold text-brand-ink">
              <span className="truncate">{v.name}</span>
              <button
                type="button"
                aria-label={t("removeVenue", { name: v.name })}
                onClick={() => onChange(value.filter((x) => x.id !== v.id))}
                className="flex size-6 shrink-0 items-center justify-center rounded-full border-none bg-transparent text-brand-ink hover:bg-surface"
              >
                <X size={14} aria-hidden />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
