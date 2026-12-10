"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Input, Select, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { Toggle } from "@/ui/Toggle";
import { useToast } from "@/ui/Toast";
import { deactivateVenue, reactivateVenue, updateVenue, type VenuePatch } from "../actions";
import { AddressSearch } from "../AddressSearch";
import { useErrorText } from "../feedback";
import { weekdayNames } from "../hours";
import type { AdminVenue, GalleryItem, HouseRule, OpeningException, OpeningHour, Tag } from "../types";
import { DAYS, VENUE_CATEGORIES, humanizeType, toCategory } from "../types";
import { GoogleCard } from "./GoogleCard";
import { DeactivateBlock, EditLayout, EditSection, GalleryEditor, Grid, ImageField, isEmail, isUrlish, RefundEditor, RulesEditor, SaveBar, SOCIALS, SummaryChips, TagGroups, useLeaveGuard, VerificationBlock } from "./kit";

type Form = Required<Omit<VenuePatch, "tagIds" | "openingHours" | "openingExceptions" | "customPolicies">> & {
  openingHours: OpeningHour[];
  openingExceptions: OpeningException[];
  customPolicies: HouseRule[];
  tags: Tag[];
};

const FIELDS = [
  "name", "venueType", "priceLevel", "capacity", "minAge", "entryPolicy", "description", "logoUrl", "coverImageUrl",
  "addressLine1", "area", "postalCode", "city", "region", "countryCode", "lat", "lng", "entranceNote", "phone", "email",
  "websiteUrl", "instagramHandle", "tiktokHandle", "facebookHandle", "snapchatHandle", "youtubeHandle", "twitterHandle",
  "googlePlaceId", "openingHours", "openingExceptions", "refundPolicy", "customPolicies",
] as const;

function toForm(v: AdminVenue): Form {
  const f = {} as Record<string, unknown>;
  for (const k of FIELDS) f[k] = v[k];
  f.venueType = toCategory(v.venueType) ?? v.venueType;
  f.openingHours = v.openingHours ?? [];
  f.openingExceptions = v.openingExceptions ?? [];
  f.customPolicies = v.customPolicies ?? [];
  f.tags = v.tags ?? [];
  return f as Form;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function VenueEditForm({ venue, gallery, catalog, isOwner, canManageGoogle = false, timeZone }: { venue: AdminVenue; gallery: { source: "venue" | "partner"; items: GalleryItem[] } | null; catalog: Record<string, Tag[]> | null; isOwner: boolean; /** Owner or admin (routes 289–291). */ canManageGoogle?: boolean; timeZone: string }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const [base, setBase] = useState(() => toForm(venue));
  const [f, setF] = useState(base);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [manualAddress, setManualAddress] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const patch = useMemo(() => {
    const p: Record<string, unknown> = {};
    for (const k of FIELDS) if (!same(f[k], base[k])) p[k] = f[k];
    if (!same(f.tags.map((x) => x.id).sort(), base.tags.map((x) => x.id).sort())) p.tagIds = f.tags.map((x) => x.id);
    return p as VenuePatch;
  }, [f, base]);
  const dirty = Object.keys(patch).length > 0;
  useLeaveGuard(dirty);

  const errors = {
    name: !f.name.trim() ? c("errorRequired") : null,
    capacity: f.capacity !== null && (!Number.isInteger(f.capacity) || f.capacity < 1 || f.capacity > 100_000) ? t("errCapacity") : null,
    email: !isEmail(f.email ?? "") ? c("errorEmail") : null,
    websiteUrl: !isUrlish(f.websiteUrl ?? "") ? t("errUrl") : null,
    hours: f.openingHours.some((h) => !h.opens || !h.closes) ? t("errHours") : null,
    refund: f.refundPolicy?.kind === "custom" && !f.refundPolicy.details?.trim() ? t("refundDetailsNeeded") : null,
  };
  const firstError = Object.values(errors).find(Boolean) ?? null;

  async function save() {
    setTried(true);
    if (firstError) return;
    setBusy(true);
    const r = await updateVenue(venue.id, patch);
    setBusy(false);
    if (!r.ok) return toast(errorText(r), "danger");
    toast(t("venueSaved"), "success");
    const next = r.data ? toForm(r.data) : f;
    setBase(next);
    setF(next);
    setTried(false);
    router.refresh();
  }

  const cat = toCategory(f.venueType);
  const doneHours = f.openingHours.length > 0;
  const sections = [
    { id: "media", label: t("secMedia"), done: !!(f.logoUrl && f.coverImageUrl) },
    { id: "info", label: t("secInfo"), done: !!(f.name && f.venueType && f.description) },
    { id: "hours", label: t("secHours"), done: doneHours },
    { id: "contact", label: t("secContact"), done: [f.phone, f.email, f.websiteUrl, f.instagramHandle].some(Boolean) },
    { id: "policies", label: t("secPolicies"), done: !!f.refundPolicy },
    { id: "location", label: t("secLocation"), done: !!(f.addressLine1 && f.city) },
    { id: "verification", label: t("secVerification"), done: venue.verificationStatus === "verified" },
    { id: "danger", label: t("secDanger"), done: false, danger: true },
  ];

  const err = (k: keyof typeof errors) => (tried ? errors[k] ?? undefined : undefined);

  return (
    <div className="flex flex-col gap-5">
      <SummaryChips
        items={[
          { label: t("sumLocation"), value: [f.area, f.city].filter(Boolean).join(", ") || null },
          { label: t("sumCategory"), value: cat ? t(`cat_${cat}`) : humanizeType(f.venueType) },
          { label: t("sumCapacity"), value: f.capacity ? String(f.capacity) : null },
          { label: t("sumEntry"), value: f.entryPolicy === "paid_on_event_nights" ? t("entryPaid") : f.entryPolicy === "depends_on_event" ? t("entryDepends") : null },
          { label: t("sumTags"), value: f.tags.length ? String(f.tags.length) : null },
        ]}
      />
      <EditLayout sections={sections} footer={<SaveBar dirty={dirty} busy={busy} onSave={save} onCancel={() => setF(base)} error={tried ? firstError : null} />}>
        <EditSection id="media" title={t("secMedia")} sub={t("mediaSub")}>
          <Grid min={260}>
            <ImageField kind="venueLogo" shape="logo" label={t("logo")} hint={t("logoHint")} value={f.logoUrl} onChange={(v) => set("logoUrl", v)} />
            <ImageField kind="venueCover" shape="cover" label={t("cover")} hint={t("coverHint")} value={f.coverImageUrl} onChange={(v) => set("coverImageUrl", v)} />
          </Grid>
          {gallery ? (
            <GalleryEditor venueId={gallery.source === "venue" ? venue.id : null} kind={gallery.source === "venue" ? "venueGallery" : "organizerGallery"} initial={gallery.items} note={gallery.source === "partner" ? t("galleryShared") : undefined} />
          ) : (
            <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{t("galleryUnavailable")}</p>
          )}
        </EditSection>

        <EditSection id="info" title={t("secInfo")}>
          <Grid>
            <Input label={t("venueName")} value={f.name} maxLength={200} required onChange={(e) => set("name", e.target.value)} error={err("name")} />
            <Select label={t("mainCategory")} value={cat ?? f.venueType ?? ""} onChange={(e) => set("venueType", e.target.value || null)}>
              {!cat && f.venueType ? <option value={f.venueType}>{humanizeType(f.venueType)}</option> : null}
              {!f.venueType ? <option value="">{t("choose")}</option> : null}
              {VENUE_CATEGORIES.map((k) => (
                <option key={k} value={k}>
                  {t(`cat_${k}`)}
                </option>
              ))}
            </Select>
            <Select label={t("priceLevel")} value={f.priceLevel ?? ""} onChange={(e) => set("priceLevel", e.target.value ? Number(e.target.value) : null)}>
              <option value="">{t("notSet")}</option>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {"€".repeat(n)}
                </option>
              ))}
            </Select>
            <Input
              label={t("capacity")}
              type="number"
              inputMode="numeric"
              min={1}
              max={100000}
              value={f.capacity ?? ""}
              onChange={(e) => set("capacity", e.target.value === "" ? null : Number(e.target.value))}
              error={err("capacity")}
            />
            <Select label={t("minAge")} value={f.minAge ?? ""} onChange={(e) => set("minAge", e.target.value ? Number(e.target.value) : null)}>
              <option value="">{t("allAges")}</option>
              <option value="18">18+</option>
              <option value="21">21+</option>
            </Select>
            <Select label={t("entry")} value={f.entryPolicy ?? ""} onChange={(e) => set("entryPolicy", e.target.value || null)}>
              <option value="">{t("notSet")}</option>
              <option value="paid_on_event_nights">{t("entryPaid")}</option>
              <option value="depends_on_event">{t("entryDepends")}</option>
            </Select>
          </Grid>
          <TagGroups
            catalog={catalog}
            selected={f.tags}
            onChange={(v) => set("tags", v)}
            groups={[
              { type: "category", title: t("tgVenueTypes") },
              { type: "party_type", title: t("tgPartyTypes") },
              { type: "music_style", title: t("tgMusicStyles") },
              { type: "extra_service", title: t("tgExtras") },
            ]}
          />
          <Textarea label={t("about")} value={f.description ?? ""} maxLength={2000} counter rows={6} placeholder={t("aboutPh")} onChange={(e) => set("description", e.target.value || null)} />
        </EditSection>

        <EditSection id="hours" title={t("secHours")} sub={t("hoursSub")}>
          <HoursEditor hours={f.openingHours} onChange={(v) => set("openingHours", v)} />
          {tried && errors.hours ? <p className="m-0 text-sm font-bold text-danger">{errors.hours}</p> : null}
          <ExceptionsEditor list={f.openingExceptions} onChange={(v) => set("openingExceptions", v)} locale={locale} timeZone={timeZone} />
        </EditSection>

        <EditSection id="contact" title={t("secContact")} sub={t("contactSub")}>
          <Grid>
            <Input label={t("phone")} type="tel" autoComplete="tel" value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value.trim() ? e.target.value : null)} />
            <Input label={t("email")} type="email" autoComplete="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value.trim() || null)} error={err("email")} />
            <Input label={t("website")} inputMode="url" placeholder="yourplace.com" value={f.websiteUrl ?? ""} onChange={(e) => set("websiteUrl", e.target.value.trim() || null)} error={err("websiteUrl")} />
          </Grid>
          {canManageGoogle ? <GoogleCard venueId={venue.id} googlePlaceId={venue.googlePlaceId} initial={venue.google} /> : null}
          <span className="text-sm font-bold text-ink">{t("socials")}</span>
          <Grid min={200}>
            {SOCIALS.map((s) => (
              <Input key={s.key} label={s.label} placeholder={s.ph} value={f[s.key] ?? ""} onChange={(e) => set(s.key, e.target.value.trim() || null)} />
            ))}
          </Grid>
        </EditSection>

        <EditSection id="policies" title={t("secPolicies")} sub={t("policiesSub")}>
          <RefundEditor label={t("refundPolicy")} value={f.refundPolicy} onChange={(v) => set("refundPolicy", v)} />
          <RulesEditor title={t("houseRules")} empty={t("noRules")} rules={f.customPolicies} onChange={(v) => set("customPolicies", v)} />
        </EditSection>

        <EditSection id="location" title={t("secLocation")} sub={t("locationSub")}>
          {!manualAddress ? (
            <AddressSearch
              id="venue-address"
              label={t("findAddress")}
              onUnavailable={() => setManualAddress(true)}
              onPick={(a) =>
                setF((x) => ({
                  ...x,
                  addressLine1: a.addressLine1 ?? a.formatted,
                  postalCode: a.postalCode,
                  city: a.city,
                  area: a.area,
                  region: a.region,
                  countryCode: a.countryCode,
                  lat: a.lat,
                  lng: a.lng,
                  googlePlaceId: a.placeId,
                }))
              }
            />
          ) : null}
          <Grid>
            <Input label={t("street")} value={f.addressLine1 ?? ""} onChange={(e) => setF((x) => ({ ...x, addressLine1: e.target.value || null, googlePlaceId: null }))} />
            <Input label={t("postalCode")} value={f.postalCode ?? ""} onChange={(e) => set("postalCode", e.target.value || null)} />
            <Input label={t("city")} value={f.city ?? ""} onChange={(e) => set("city", e.target.value || null)} />
            <Input label={t("area")} optional={c("optional")} value={f.area ?? ""} onChange={(e) => set("area", e.target.value || null)} />
            <Select label={t("country")} value={f.countryCode ?? ""} onChange={(e) => set("countryCode", e.target.value || null)}>
              {f.countryCode && !["FR", "MA", "BE", "CH"].includes(f.countryCode) ? <option value={f.countryCode}>{f.countryCode}</option> : null}
              {!f.countryCode ? <option value="">{t("choose")}</option> : null}
              <option value="FR">{t("countryFR")}</option>
              <option value="MA">{t("countryMA")}</option>
              <option value="BE">{t("countryBE")}</option>
              <option value="CH">{t("countryCH")}</option>
            </Select>
          </Grid>
          <MapEmbed lat={f.lat} lng={f.lng} label={t("mapOf", { name: f.name })} empty={t("mapEmpty")} />
          <Textarea label={t("entranceNote")} hint={t("entranceHint")} optional={c("optional")} rows={2} maxLength={200} counter value={f.entranceNote ?? ""} onChange={(e) => set("entranceNote", e.target.value || null)} />
        </EditSection>

        <EditSection id="verification" title={t("secVerification")}>
          <VerificationBlock status={venue.verificationStatus} verifiedAt={venue.verifiedAt} />
        </EditSection>

        <EditSection id="danger" title={t("secDanger")} tone="danger">
          <DeactivateBlock
            name={venue.name}
            isOwner={isOwner}
            isActive={venue.isActive}
            body={t("deactivateBody")}
            onDeactivate={(n) => deactivateVenue(venue.id, n)}
            onReactivate={() => reactivateVenue(venue.id)}
          />
        </EditSection>
      </EditLayout>
    </div>
  );
}

function MapEmbed({ lat, lng, label, empty }: { lat: number | null; lng: number | null; label: string; empty: string }) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;
  if (key && lat !== null && lng !== null)
    return <iframe title={label} src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${lat},${lng}&zoom=16`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-[220px] w-full rounded-[20px] border-none" />;
  return (
    <div role="img" aria-label={label} className="relative flex h-[180px] items-end rounded-[20px] p-3 [background:repeating-linear-gradient(135deg,#dcd6f0_0_16px,#e7e2f7_16px_32px)]">
      {lat !== null && lng !== null ? <span aria-hidden className="absolute left-[48%] top-[42%] size-[30px] rounded-full border-[5px] border-white bg-brand" /> : <span className="rounded-full bg-surface px-3 py-1.5 text-xs font-bold text-muted">{empty}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Opening hours: per day switch, one or more ranges
// ---------------------------------------------------------------------------

function HoursEditor({ hours, onChange }: { hours: OpeningHour[]; onChange: (h: OpeningHour[]) => void }) {
  const t = useT("wsVenues");
  const locale = useLocale();
  const names = weekdayNames(locale, "long");
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {DAYS.map((day) => {
        const ranges = hours.map((h, i) => ({ h, i })).filter((x) => x.h.day === day);
        const open = ranges.length > 0;
        return (
          <li key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-tile bg-bg px-4 py-3">
            <span className="w-[150px] shrink-0">
              <Toggle
                checked={open}
                onChange={(v) => onChange(v ? [...hours, { day, opens: "22:00", closes: "05:00" }] : hours.filter((h) => h.day !== day))}
                label={<span className="capitalize">{names[day]}</span>}
              />
            </span>
            {open ? (
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                {ranges.map(({ h, i }) => (
                  <span key={i} className="flex flex-wrap items-center gap-2">
                    <input type="time" aria-label={t("opens")} value={h.opens} onChange={(e) => onChange(hours.map((x, j) => (j === i ? { ...x, opens: e.target.value } : x)))} className="h-10 rounded-field border-[1.5px] border-line bg-surface px-2.5 text-sm text-ink" />
                    <span aria-hidden className="text-muted">–</span>
                    <input type="time" aria-label={t("closes")} value={h.closes} onChange={(e) => onChange(hours.map((x, j) => (j === i ? { ...x, closes: e.target.value } : x)))} className="h-10 rounded-field border-[1.5px] border-line bg-surface px-2.5 text-sm text-ink" />
                    {h.closes && h.opens && h.closes <= h.opens ? <span className="text-xs text-muted">{t("nextDay")}</span> : null}
                    {ranges.length > 1 ? (
                      <button type="button" aria-label={t("removeRange")} onClick={() => onChange(hours.filter((_, j) => j !== i))} className="grid size-8 place-items-center rounded-full text-muted hover:text-danger">
                        <X size={16} />
                      </button>
                    ) : null}
                  </span>
                ))}
                {ranges.length < 3 ? (
                  <button type="button" onClick={() => onChange([...hours, { day, opens: "19:00", closes: "23:00" }])} className="self-start text-[13px] font-extrabold text-brand">
                    {t("addRange")}
                  </button>
                ) : null}
              </span>
            ) : (
              <span className="text-sm text-muted">{t("closed")}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ExceptionsEditor({ list, onChange, locale, timeZone }: { list: OpeningException[]; onChange: (l: OpeningException[]) => void; locale: "fr" | "en"; timeZone: string }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const [open, setOpen] = useState(false);
  const empty: OpeningException = { date: "", closedAllDay: true, opens: null, closes: null, reason: null };
  const [draft, setDraft] = useState<OpeningException>(empty);
  const today = new Date().toISOString().slice(0, 10);
  const valid = !!draft.date && draft.date >= today && (draft.closedAllDay || (!!draft.opens && !!draft.closes)) && !list.some((x) => x.date === draft.date);
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="flex flex-col gap-2.5">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-ink">{t("exceptions")}</span>
        <Button
          variant="secondary"
          size="sm"
          icon={<Plus size={16} />}
          onClick={() => {
            setDraft(empty);
            setOpen(true);
          }}
        >
          {t("addException")}
        </Button>
      </span>
      {sorted.length === 0 ? <p className="m-0 text-sm text-muted">{t("noExceptions")}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {sorted.map((x) => (
          <li key={x.date} className="flex flex-wrap items-center gap-3 rounded-tile bg-bg px-4 py-3">
            <strong className="text-sm capitalize text-ink">{formatDate(`${x.date}T12:00:00Z`, "day", locale, "UTC")}</strong>
            <span className="min-w-0 flex-1 text-[13px] text-ink-2">
              {x.closedAllDay ? t("closedAllDay") : t("specialHours", { from: x.opens ?? "", to: x.closes ?? "" })}
              {x.reason ? ` · ${x.reason}` : ""}
            </span>
            <button type="button" aria-label={c("remove")} onClick={() => onChange(list.filter((y) => y.date !== x.date))} className="grid size-8 place-items-center rounded-full text-muted hover:text-danger">
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title={t("addExceptionTitle")}
        sub={t("exceptionSub", { tz: timeZone })}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {c("cancel")}
            </Button>
            <Button
              disabled={!valid}
              onClick={() => {
                onChange([...list, { ...draft, opens: draft.closedAllDay ? null : draft.opens, closes: draft.closedAllDay ? null : draft.closes, reason: (draft.reason ?? "").trim() || null }]);
                setOpen(false);
              }}
            >
              {c("add")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input label={t("date")} type="date" min={today} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} error={draft.date && list.some((x) => x.date === draft.date) ? t("exceptionExists") : undefined} />
          <Toggle checked={draft.closedAllDay} onChange={(v) => setDraft({ ...draft, closedAllDay: v, opens: v ? null : "22:00", closes: v ? null : "02:00" })} label={t("closedAllDay")} />
          {!draft.closedAllDay ? (
            <Grid min={120}>
              <Input label={t("opens")} type="time" value={draft.opens ?? ""} onChange={(e) => setDraft({ ...draft, opens: e.target.value })} />
              <Input label={t("closes")} type="time" value={draft.closes ?? ""} onChange={(e) => setDraft({ ...draft, closes: e.target.value })} />
            </Grid>
          ) : null}
          <Input label={t("reason")} optional={c("optional")} maxLength={80} placeholder={t("reasonPh")} value={draft.reason ?? ""} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
}
