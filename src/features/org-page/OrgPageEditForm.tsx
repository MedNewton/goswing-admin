"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Input, Select, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { DeactivateBlock, EditLayout, EditSection, GalleryEditor, Grid, ImageField, isEmail, isUrlish, RefundEditor, RulesEditor, SaveBar, SOCIALS, SummaryChips, TagGroups, useLeaveGuard, VerificationBlock } from "@/features/venues/edit/kit";
import { useErrorText } from "@/features/venues/feedback";
import type { GalleryItem, Tag } from "@/features/venues/types";
import { deactivateOrganizer, reactivateOrganizer, setOrganizerTags, updateOrganizer, type OrganizerPatch } from "./actions";
import { ORGANIZER_TYPES, type AdminOrganizer, type OrganizerType } from "./types";

const FIELDS = [
  "name", "tagline", "about", "logoUrl", "coverImageUrl", "city", "countryCode", "otherCities", "email", "phone", "websiteUrl",
  "instagramHandle", "tiktokHandle", "facebookHandle", "snapchatHandle", "youtubeHandle", "twitterHandle", "soundcloudHandle",
  "organizerType", "audienceMinAge", "establishedYear", "defaultRefundPolicy", "customPolicies",
] as const;
type Form = Required<OrganizerPatch>;

function toForm(o: AdminOrganizer): Form {
  const f = {} as Record<string, unknown>;
  for (const k of FIELDS) f[k] = o[k];
  return f as Form;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function OrgPageEditForm({ org, tags, gallery, catalog, isOwner }: { org: AdminOrganizer; tags: Tag[] | null; gallery: GalleryItem[] | null; catalog: Record<string, Tag[]> | null; isOwner: boolean }) {
  const t = useT("wsPage");
  const v = useT("wsVenues");
  const c = useT("common");
  const toast = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const legacy = !org.hasNewFields;
  const typeLabel = (k: OrganizerType) => (k === "other" ? t("typeOther") : t(`type_${k}`));
  const [base, setBase] = useState(() => ({ form: toForm(org), tags: tags ?? [] }));
  const [f, setF] = useState(base.form);
  const [selTags, setSelTags] = useState(base.tags);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [newCity, setNewCity] = useState("");
  const set = <K extends keyof Form>(k: K, val: Form[K]) => setF((x) => ({ ...x, [k]: val }));

  const patch = useMemo(() => {
    const p: Record<string, unknown> = {};
    for (const k of FIELDS) if (!same(f[k], base.form[k])) p[k] = f[k];
    return p as OrganizerPatch;
  }, [f, base]);
  const tagsDirty = tags !== null && !same(selTags.map((x) => x.id).sort(), base.tags.map((x) => x.id).sort());
  const dirty = Object.keys(patch).length > 0 || tagsDirty;
  useLeaveGuard(dirty);

  const year = new Date().getFullYear();
  const errors = {
    name: !f.name.trim() ? c("errorRequired") : null,
    email: !isEmail(f.email ?? "") ? c("errorEmail") : null,
    websiteUrl: !isUrlish(f.websiteUrl ?? "") ? v("errUrl") : null,
    year: f.establishedYear !== null && (!Number.isInteger(f.establishedYear) || f.establishedYear < 1900 || f.establishedYear > year) ? t("errYear", { year }) : null,
    refund: f.defaultRefundPolicy?.kind === "custom" && !f.defaultRefundPolicy.details?.trim() ? v("refundDetailsNeeded") : null,
  };
  const firstError = Object.values(errors).find(Boolean) ?? null;
  const err = (k: keyof typeof errors) => (tried ? errors[k] ?? undefined : undefined);

  async function save() {
    setTried(true);
    if (firstError) return;
    setBusy(true);
    const [a, b] = await Promise.all([Object.keys(patch).length ? updateOrganizer(patch, legacy) : null, tagsDirty ? setOrganizerTags(selTags.map((x) => x.id)) : null]);
    setBusy(false);
    const bad = [a, b].find((r) => r && !r.ok);
    if (bad && !bad.ok) {
      // Keep what did save as the new baseline.
      if (a?.ok) setBase((x) => ({ ...x, form: f }));
      if (b?.ok) setBase((x) => ({ ...x, tags: selTags }));
      return toast(errorText(bad), "danger");
    }
    toast(t("pageSaved"), "success");
    setBase({ form: f, tags: selTags });
    setTried(false);
    router.refresh();
  }

  function addCity() {
    const name = newCity.trim();
    if (!name || name.length > 60 || f.otherCities.length >= 10) return;
    if (f.otherCities.some((x) => x.toLowerCase() === name.toLowerCase()) || name.toLowerCase() === (f.city ?? "").toLowerCase()) {
      setCityOpen(false);
      setNewCity("");
      return;
    }
    set("otherCities", [...f.otherCities, name]);
    setNewCity("");
    setCityOpen(false);
  }

  const sections = [
    { id: "media", label: v("secMedia"), done: !!(f.logoUrl && f.coverImageUrl) },
    { id: "info", label: v("secInfo"), done: !!(f.name && f.about) },
    { id: "contact", label: v("secContact"), done: [f.email, f.websiteUrl, f.instagramHandle].some(Boolean) },
    { id: "policies", label: v("secPolicies"), done: !!f.defaultRefundPolicy },
    { id: "location", label: v("secLocation"), done: !!f.city },
    { id: "verification", label: v("secVerification"), done: org.verificationStatus === "verified" },
    { id: "danger", label: v("secDanger"), done: false, danger: true },
  ];

  return (
    <div className="flex flex-col gap-5">
      <SummaryChips
        items={[
          { label: t("sumBase"), value: f.city },
          { label: t("sumType"), value: f.organizerType ? typeLabel(f.organizerType) : null },
          { label: t("sumSince"), value: f.establishedYear ? String(f.establishedYear) : null },
          { label: t("sumAge"), value: f.audienceMinAge ? `${f.audienceMinAge}+` : null },
          { label: v("sumTags"), value: selTags.length ? String(selTags.length) : null },
        ]}
      />
      <EditLayout sections={sections} footer={<SaveBar dirty={dirty} busy={busy} onSave={save} onCancel={() => { setF(base.form); setSelTags(base.tags); }} error={tried ? firstError : null} />}>
        <EditSection id="media" title={v("secMedia")} sub={t("mediaSub")}>
          <Grid min={260}>
            <ImageField kind="organizerImage" shape="logo" label={v("logo")} hint={v("logoHint")} value={f.logoUrl} onChange={(x) => set("logoUrl", x)} />
            <ImageField kind="organizerImage" shape="cover" label={v("cover")} hint={v("coverHint")} value={f.coverImageUrl} onChange={(x) => set("coverImageUrl", x)} />
          </Grid>
          {gallery ? <GalleryEditor venueId={null} kind="organizerGallery" initial={gallery} /> : <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{v("galleryUnavailable")}</p>}
        </EditSection>

        <EditSection id="info" title={v("secInfo")}>
          <Grid>
            <Input label={t("pageName")} value={f.name} maxLength={120} required onChange={(e) => set("name", e.target.value)} error={err("name")} hint={org.verificationStatus === "verified" ? t("renameRecheck") : undefined} />
            <Select label={t("type")} value={f.organizerType ?? ""} disabled={legacy} hint={legacy ? t("soonField") : undefined} onChange={(e) => set("organizerType", (e.target.value || null) as Form["organizerType"])}>
              <option value="">{v("notSet")}</option>
              {ORGANIZER_TYPES.map((k) => (
                <option key={k} value={k}>
                  {typeLabel(k)}
                </option>
              ))}
            </Select>
            <Input label={t("activeSince")} type="number" inputMode="numeric" min={1900} max={year} placeholder={String(year)} value={f.establishedYear ?? ""} onChange={(e) => set("establishedYear", e.target.value ? Number(e.target.value) : null)} error={err("year")} />
            <Select label={t("audienceAge")} value={f.audienceMinAge ?? ""} disabled={legacy} hint={legacy ? t("soonField") : undefined} onChange={(e) => set("audienceMinAge", e.target.value ? (Number(e.target.value) as 18 | 21) : null)}>
              <option value="">{v("allAges")}</option>
              <option value="18">18+</option>
              <option value="21">21+</option>
            </Select>
          </Grid>
          <Input label={t("tagline")} optional={c("optional")} maxLength={120} placeholder={t("taglinePh")} value={f.tagline ?? ""} onChange={(e) => set("tagline", e.target.value || null)} />
          {tags !== null ? (
            <TagGroups
              catalog={catalog}
              selected={selTags}
              onChange={setSelTags}
              groups={[
                { type: "party_type", title: t("tgEventTypes") },
                { type: "music_style", title: v("tgMusicStyles") },
                { type: "audience", title: t("tgAudience") },
              ]}
            />
          ) : (
            <p className="m-0 text-sm text-muted">{v("tagsUnavailable")}</p>
          )}
          <Textarea label={t("about")} rows={6} maxLength={2000} counter placeholder={t("aboutPh")} value={f.about ?? ""} onChange={(e) => set("about", e.target.value || null)} />
        </EditSection>

        <EditSection id="contact" title={v("secContact")} sub={t("contactSub")}>
          <Grid>
            <Input label={t("publicEmail")} type="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value.trim() || null)} error={err("email")} />
            <Input label={v("phone")} type="tel" value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value.trim() ? e.target.value : null)} />
            <Input label={v("website")} inputMode="url" placeholder="yourcollective.com" value={f.websiteUrl ?? ""} onChange={(e) => set("websiteUrl", e.target.value.trim() || null)} error={err("websiteUrl")} />
          </Grid>
          <span className="text-sm font-bold text-ink">{v("socials")}</span>
          <Grid min={200}>
            {SOCIALS.map((s) => (
              <Input key={s.key} label={s.label} placeholder={s.ph} value={f[s.key] ?? ""} onChange={(e) => set(s.key, e.target.value.trim() || null)} />
            ))}
            <Input label="SoundCloud" placeholder="yourcollective" disabled={legacy} hint={legacy ? t("soonField") : undefined} value={f.soundcloudHandle ?? ""} onChange={(e) => set("soundcloudHandle", e.target.value.trim() || null)} />
          </Grid>
        </EditSection>

        <EditSection id="policies" title={v("secPolicies")} sub={t("policiesSub")}>
          <RefundEditor label={t("defaultRefund")} value={f.defaultRefundPolicy} onChange={(x) => set("defaultRefundPolicy", x)} />
          <RulesEditor title={t("defaultRules")} empty={v("noRules")} rules={f.customPolicies} onChange={(x) => set("customPolicies", x)} />
        </EditSection>

        <EditSection id="location" title={v("secLocation")} sub={t("locationSub")}>
          <Grid>
            <Input label={t("baseCity")} maxLength={60} value={f.city ?? ""} onChange={(e) => set("city", e.target.value || null)} />
            <Select label={v("country")} value={f.countryCode ?? ""} onChange={(e) => set("countryCode", e.target.value || null)}>
              {f.countryCode && !["FR", "MA", "BE", "CH"].includes(f.countryCode) ? <option value={f.countryCode}>{f.countryCode}</option> : null}
              {!f.countryCode ? <option value="">{v("choose")}</option> : null}
              <option value="FR">{v("countryFR")}</option>
              <option value="MA">{v("countryMA")}</option>
              <option value="BE">{v("countryBE")}</option>
              <option value="CH">{v("countryCH")}</option>
            </Select>
          </Grid>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-bold text-ink">
              {t("otherCities")} <span className="font-semibold text-muted">· {t("otherCitiesHint")}</span>
            </span>
            {legacy ? (
              <p className="m-0 text-sm text-muted">{t("soonField")}</p>
            ) : (
              <span className="flex flex-wrap gap-1.5">
                {f.otherCities.map((city) => (
                  <span key={city} className="inline-flex h-9 items-center gap-1 rounded-full bg-brand-soft pl-3.5 pr-1 text-[13px] font-bold text-brand-ink">
                    {city}
                    <button type="button" aria-label={t("removeCity", { city })} onClick={() => set("otherCities", f.otherCities.filter((x) => x !== city))} className="grid size-7 place-items-center rounded-full">
                      <X size={14} />
                    </button>
                  </span>
                ))}
                {f.otherCities.length < 10 ? (
                  <button type="button" onClick={() => setCityOpen(true)} className="inline-flex h-9 items-center gap-1 rounded-full border-[1.5px] border-dashed border-line-strong px-3.5 text-[13px] font-bold text-ink-2">
                    <Plus size={14} aria-hidden />
                    {t("addCity")}
                  </button>
                ) : null}
              </span>
            )}
          </div>
          <Modal
            open={cityOpen}
            onClose={() => setCityOpen(false)}
            size="sm"
            title={t("addCityTitle")}
            sub={t("otherCitiesHint")}
            closeLabel={c("close")}
            footer={
              <>
                <Button variant="secondary" onClick={() => setCityOpen(false)}>
                  {c("cancel")}
                </Button>
                <Button onClick={addCity} disabled={!newCity.trim()}>
                  {c("add")}
                </Button>
              </>
            }
          >
            <Input
              label={v("city")}
              autoFocus
              maxLength={60}
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCity();
                }
              }}
            />
          </Modal>
        </EditSection>

        <EditSection id="verification" title={v("secVerification")}>
          <VerificationBlock status={org.verificationStatus} verifiedAt={org.verifiedAt} />
        </EditSection>

        <EditSection id="danger" title={v("secDanger")} tone="danger">
          <DeactivateBlock name={org.name} isOwner={isOwner} isActive={org.isActive} body={t("deactivateBody")} onDeactivate={deactivateOrganizer} onReactivate={reactivateOrganizer} />
        </EditSection>
      </EditLayout>
    </div>
  );
}
