"use client";

import { useState } from "react";
import { Clock, DoorOpen, MapPin, Plus, Store, X } from "lucide-react";
import { useT } from "@/i18n/client";
import { Chip } from "@/ui/Chip";
import { Input, Select } from "@/ui/Field";
import { Toggle } from "@/ui/Toggle";
import { AMENITIES, COUNTRIES, DAYS, DRESS_CODES, MAX_RULES, MIN_AGES, VENUE_TYPES, type DayHours, type VenueTypeKey } from "./model";
import { GroupLabel, Section, SegPick, type StepProps } from "./parts";
import { PlaceSearch } from "./PlaceSearch";

const timeCls =
  "h-10 w-[104px] min-w-0 rounded-field border-[1.5px] border-line bg-surface px-2.5 text-sm font-bold text-ink outline-none focus:border-brand focus:shadow-[var(--shadow-focus)]";

/** Step 4 for venues: details, address, hours and door rules. */
export function StepVenue({ s, set, errors }: StepProps) {
  const t = useT("onboarding");
  const opt = t("optional");
  const fromGoogle = !!s.googlePlaceId;
  const [manual, setManual] = useState(fromGoogle || !!s.address || !!s.city);
  const [placesOff, setPlacesOff] = useState(false);
  const showFields = manual || fromGoogle || placesOff || errors.includes("address") || errors.includes("city");

  const setDay = (i: number, patch: Partial<DayHours>) => set({ hours: s.hours.map((h, j) => (j === i ? { ...h, ...patch } : h)) });
  const toggleAmenity = (a: (typeof AMENITIES)[number]) => set({ amenities: s.amenities.includes(a) ? s.amenities.filter((x) => x !== a) : [...s.amenities, a] });
  const regionNames = (() => {
    try {
      return new Intl.DisplayNames([s.language === "en" ? "en" : "fr"], { type: "region" });
    } catch {
      return null;
    }
  })();

  return (
    <>
      <Section icon={<Store size={22} />} eyebrow={t("venueEyebrow")} title={t("venueTitle")} sub={t("venueSub")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={t("venueType")}
            required
            value={s.venueType}
            onChange={(e) => set({ venueType: e.target.value as VenueTypeKey | "" })}
            error={errors.includes("venueType") ? t("feVenueType") : undefined}
          >
            <option value="" disabled>
              {t("venueTypePh")}
            </option>
            {VENUE_TYPES.map((v) => (
              <option key={v} value={v}>
                {t(`vt.${v}`)}
              </option>
            ))}
          </Select>
          <Input
            label={t("capacity")}
            optional={opt}
            inputMode="numeric"
            maxLength={6}
            placeholder={t("capacityPh")}
            value={s.capacity}
            onChange={(e) => set({ capacity: e.target.value.replace(/\D/g, "") })}
            error={errors.includes("capacity") ? t("feNumber") : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <GroupLabel label={t("priceRange")} />
          <SegPick
            label={t("priceRange")}
            value={s.priceLevel}
            onChange={(v) => set({ priceLevel: v })}
            options={([1, 2, 3, 4] as const).map((n) => ({ value: n, label: "€".repeat(n) }))}
          />
        </div>
      </Section>

      <Section icon={<MapPin size={22} />} eyebrow={t("addressEyebrow")} title={t("addressTitle")} sub={t("addressSub")}>
        {placesOff ? (
          <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{t("placesOff")}</p>
        ) : (
          <PlaceSearch
            initial={s.placeLabel}
            onUnavailable={() => setPlacesOff(true)}
            onPick={(p) =>
              set({
                placeLabel: p.label,
                googlePlaceId: p.placeId,
                address: p.address,
                city: p.city,
                postalCode: p.postalCode,
                region: p.region,
                countryCode: (COUNTRIES as readonly string[]).includes(p.countryCode) ? p.countryCode : s.countryCode,
                lat: p.lat,
                lng: p.lng,
              })
            }
          />
        )}
        {!showFields ? (
          <button type="button" onClick={() => setManual(true)} className="self-start border-none bg-transparent p-0 text-sm font-extrabold text-brand-ink hover:underline">
            {t("enterManually")}
          </button>
        ) : (
          <div className="flex flex-col gap-4">
            {fromGoogle ? <div className="text-sm font-bold text-success">{t("filledFromGoogle")}</div> : null}
            <Input
              label={t("address")}
              required
              autoComplete="address-line1"
              maxLength={300}
              placeholder={t("addressPh")}
              value={s.address}
              onChange={(e) => set({ address: e.target.value })}
              error={errors.includes("address") ? t("feAddress") : undefined}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("city")}
                required
                autoComplete="address-level2"
                maxLength={120}
                value={s.city}
                onChange={(e) => set({ city: e.target.value })}
                error={errors.includes("city") ? t("feCity") : undefined}
              />
              <Input label={t("postalCode")} autoComplete="postal-code" maxLength={20} value={s.postalCode} onChange={(e) => set({ postalCode: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t("region")} optional={opt} autoComplete="address-level1" maxLength={120} value={s.region} onChange={(e) => set({ region: e.target.value })} />
              <Select label={t("country")} value={s.countryCode} onChange={(e) => set({ countryCode: e.target.value })}>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {regionNames?.of(c) ?? c}
                  </option>
                ))}
              </Select>
            </div>
            {s.lat !== null && s.lng !== null ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-tile bg-success-soft px-4 py-3 text-sm">
                <span className="flex items-center gap-2 font-extrabold text-success">
                  <MapPin size={16} aria-hidden />
                  {t("pinned")}
                </span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}${s.googlePlaceId ? `&query_place_id=${encodeURIComponent(s.googlePlaceId)}` : ""}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-extrabold"
                >
                  {t("openMaps")}
                </a>
              </div>
            ) : placesOff ? null : (
              <p className="m-0 text-[13px] text-muted">{t("notPinned")}</p>
            )}
          </div>
        )}
      </Section>

      <Section icon={<Clock size={22} />} eyebrow={t("hoursEyebrow")} title={t("hoursTitle")} sub={t("hoursSub")}>
        <div className="flex flex-col divide-y divide-line-soft">
          {DAYS.map((d) => {
            const h = s.hours[d]!;
            return (
              <div key={d} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 py-2">
                <Toggle checked={h.on} onChange={(on) => setDay(d, { on })} />
                <span className="w-24 shrink-0 font-extrabold text-ink">{t(`day${d}` as "day0")}</span>
                {h.on ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <input type="time" aria-label={`${t(`day${d}` as "day0")} · ${t("opens")}`} className={timeCls} value={h.opens} onChange={(e) => setDay(d, { opens: e.target.value })} />
                    <span aria-hidden className="text-muted">→</span>
                    <input type="time" aria-label={`${t(`day${d}` as "day0")} · ${t("closes")}`} className={timeCls} value={h.closes} onChange={(e) => setDay(d, { closes: e.target.value })} />
                  </span>
                ) : (
                  <span className="font-bold text-subtle">{t("closed")}</span>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <Section icon={<DoorOpen size={22} />} eyebrow={t("doorEyebrow")} title={t("doorTitle")} sub={t("doorSub")}>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <GroupLabel label={t("minAge")} />
            <SegPick label={t("minAge")} value={s.minAge} onChange={(v) => set({ minAge: v })} options={MIN_AGES.map((a) => ({ value: a, label: t(`age_${a}`) }))} />
          </div>
          <div className="flex flex-col gap-2">
            <GroupLabel label={t("dressCode")} />
            <SegPick label={t("dressCode")} value={s.dressCode} onChange={(v) => set({ dressCode: v })} options={DRESS_CODES.map((a) => ({ value: a, label: t(`dress_${a}`) }))} />
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <GroupLabel label={t("goodToKnow")} hint={t("goodToKnowHint")} />
          <div role="group" aria-label={t("goodToKnow")} className="flex flex-wrap gap-2">
            {AMENITIES.map((a) => (
              <Chip key={a} variant="soft" on={s.amenities.includes(a)} onClick={() => toggleAmenity(a)}>
                {t(`am_${a}`)}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <GroupLabel label={t("houseRules")} optional={opt} hint={t("houseRulesHint")} />
          {s.houseRules.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                aria-label={`${t("houseRules")} ${i + 1}`}
                maxLength={200}
                placeholder={t("rulePh")}
                value={r}
                fieldClassName="flex-1"
                className="flex-1"
                onChange={(e) => set({ houseRules: s.houseRules.map((x, j) => (j === i ? e.target.value : x)) })}
              />
              <button
                type="button"
                aria-label={t("removeRule")}
                onClick={() => set({ houseRules: s.houseRules.length > 1 ? s.houseRules.filter((_, j) => j !== i) : [""] })}
                className="flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line bg-surface text-muted hover:text-danger"
              >
                <X size={16} aria-hidden />
              </button>
            </div>
          ))}
          {s.houseRules.length < MAX_RULES ? (
            <button type="button" onClick={() => set({ houseRules: [...s.houseRules, ""] })} className="inline-flex items-center gap-1.5 self-start border-none bg-transparent p-0 text-sm font-extrabold text-brand-ink hover:underline">
              <Plus size={16} aria-hidden />
              {t("addRule")}
            </button>
          ) : null}
        </div>
      </Section>
    </>
  );
}
