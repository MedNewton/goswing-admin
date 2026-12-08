"use client";

import { ChevronLeft, ImageIcon, Mail, Plus, Star, X } from "lucide-react";
import { useT } from "@/i18n/client";
import { Chip } from "@/ui/Chip";
import { Input, Textarea } from "@/ui/Field";
import { initials } from "@/ui/Avatar";
import { cn } from "@/ui/cn";
import { MAX_GENRES, MAX_PHOTOS } from "./model";
import { GroupLabel, Section, UploadButton, bgImage, outlineBtn, removeBtn, type StepProps } from "./parts";

export type MusicTag = { id: string; label: string };

/** Step 3 · public page: identity, photos, contact. */
export function StepPage({ s, set, errors, tags }: StepProps & { tags: MusicTag[] }) {
  const t = useT("onboarding");
  const venue = s.kind === "venue";
  const opt = t("optional");

  const toggleTag = (id: string) => {
    const has = s.musicTagIds.includes(id);
    if (!has && s.musicTagIds.length >= MAX_GENRES) return;
    set({ musicTagIds: has ? s.musicTagIds.filter((x) => x !== id) : [...s.musicTagIds, id] });
  };
  const moveLeft = (i: number) => {
    if (i <= 0) return;
    const g = [...s.gallery];
    [g[i - 1], g[i]] = [g[i]!, g[i - 1]!];
    set({ gallery: g });
  };

  return (
    <>
      <Section icon={<Star size={22} />} eyebrow={t("identityEyebrow")} title={venue ? t("step3Venue") : t("step3Org")} sub={t("identitySub")}>
        <div className="flex flex-wrap items-center gap-[18px]">
          <span
            aria-hidden
            className={cn(
              "flex size-24 shrink-0 items-center justify-center text-[26px] font-extrabold",
              venue ? "rounded-[24px]" : "rounded-full",
              s.logoUrl ? "bg-surface-2" : s.name.trim() ? "bg-gradient-to-br from-brand to-live text-white" : "border-2 border-dashed border-line-strong bg-bg text-subtle",
            )}
            style={s.logoUrl ? bgImage(s.logoUrl) : undefined}
          >
            {s.logoUrl ? null : s.name.trim() ? initials(s.name) : <Plus size={26} />}
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <UploadButton kind="organizerImage" className={outlineBtn} onUploaded={([u]) => u && set({ logoUrl: u })}>
                {s.logoUrl ? t("changeLogo") : t("uploadLogo")}
              </UploadButton>
              {s.logoUrl ? (
                <button type="button" className={removeBtn} onClick={() => set({ logoUrl: "" })}>
                  {t("remove")}
                </button>
              ) : null}
            </div>
            <span className="text-[13px] text-muted">{t("logoHint")}</span>
          </div>
        </div>
        <Input
          label={venue ? t("venueName") : t("orgName")}
          required
          maxLength={100}
          placeholder={venue ? t("venueNamePh") : t("orgNamePh")}
          value={s.name}
          onChange={(e) => set({ name: e.target.value })}
          error={errors.includes("name") ? t("feName") : undefined}
        />
        <Input label={t("tagline")} optional={opt} maxLength={200} placeholder={venue ? t("taglineVenuePh") : t("taglineOrgPh")} value={s.tagline} onChange={(e) => set({ tagline: e.target.value })} />
        <Textarea label={t("about")} optional={opt} rows={3} maxLength={2000} counter placeholder={venue ? t("aboutVenuePh") : t("aboutOrgPh")} value={s.about} onChange={(e) => set({ about: e.target.value })} />
        <div className="flex flex-col gap-2.5">
          <GroupLabel label={t("music")} hint={t("musicHint")} />
          {tags.length > 0 ? (
            <div role="group" aria-label={t("music")} className="flex flex-wrap gap-2">
              {tags.map((g) => {
                const on = s.musicTagIds.includes(g.id);
                return (
                  <Chip key={g.id} variant="soft" on={on} disabled={!on && s.musicTagIds.length >= MAX_GENRES} onClick={() => toggleTag(g.id)} className="disabled:opacity-50">
                    {g.label}
                  </Chip>
                );
              })}
            </div>
          ) : (
            <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{t("musicEmpty")}</p>
          )}
        </div>
      </Section>

      <Section icon={<ImageIcon size={22} />} eyebrow={t("photosEyebrow")} title={t("photosTitle")} sub={t("photosSub")}>
        {s.coverUrl ? (
          <div className="relative h-36 overflow-hidden rounded-panel sm:h-44" style={bgImage(s.coverUrl)}>
            <span className="absolute bottom-3 right-3 flex flex-wrap gap-2">
              <UploadButton kind="organizerImage" className={cn(outlineBtn, "h-9 px-4 text-[13px]")} onUploaded={([u]) => u && set({ coverUrl: u })}>
                {t("changeCover")}
              </UploadButton>
              <button type="button" onClick={() => set({ coverUrl: "" })} className={cn(outlineBtn, "h-9 px-4 text-[13px] text-danger")}>
                {t("remove")}
              </button>
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-panel border-2 border-dashed border-line-strong bg-bg px-4 py-7 text-center">
            <ImageIcon size={26} className="text-subtle" aria-hidden />
            <UploadButton kind="organizerImage" className={outlineBtn} onUploaded={([u]) => u && set({ coverUrl: u })}>
              {t("uploadCover")}
            </UploadButton>
            <span className="text-[13px] text-muted">{t("coverHint")}</span>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
          {s.gallery.map((u, i) => (
            <span key={u + i} className="relative h-24 overflow-hidden rounded-tile bg-surface-2" style={bgImage(u)}>
              {i > 0 ? (
                <button type="button" aria-label={t("moveLeft")} onClick={() => moveLeft(i)} className="absolute bottom-1.5 left-1.5 flex size-7 items-center justify-center rounded-full border-none bg-ink/70 text-white">
                  <ChevronLeft size={16} aria-hidden />
                </button>
              ) : null}
              <button type="button" aria-label={t("removePhoto")} onClick={() => set({ gallery: s.gallery.filter((_, j) => j !== i) })} className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full border-none bg-ink/70 text-white">
                <X size={14} aria-hidden />
              </button>
            </span>
          ))}
          {s.gallery.length < MAX_PHOTOS ? (
            <UploadButton
              kind="organizerImage"
              multiple
              max={MAX_PHOTOS - s.gallery.length}
              onUploaded={(urls) => set({ gallery: [...s.gallery, ...urls].slice(0, MAX_PHOTOS) })}
              className="flex h-24 items-center justify-center gap-1 rounded-tile border-2 border-dashed border-line-strong bg-bg text-sm font-extrabold text-muted hover:border-brand hover:text-brand-ink disabled:opacity-60"
            >
              <Plus size={16} aria-hidden />
              {t("addPhoto")}
            </UploadButton>
          ) : null}
        </div>
        <span className="text-[13px] text-muted">{t("galleryHint")}</span>
      </Section>

      <Section icon={<Mail size={22} />} eyebrow={t("contactEyebrow")} title={t("contactTitle")} sub={t("contactSub")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t("publicEmail")}
            required
            type="email"
            autoComplete="email"
            maxLength={200}
            placeholder={t("publicEmailPh")}
            value={s.email}
            onChange={(e) => set({ email: e.target.value })}
            error={errors.includes("email") ? t("feEmail") : undefined}
          />
          <Input label={t("publicPhone")} optional={opt} type="tel" maxLength={40} placeholder={t("publicPhonePh")} value={s.publicPhone} onChange={(e) => set({ publicPhone: e.target.value })} />
        </div>
        <Input
          label={t("website")}
          optional={opt}
          type="url"
          inputMode="url"
          maxLength={300}
          placeholder={t("websitePh")}
          value={s.website}
          onChange={(e) => set({ website: e.target.value })}
          error={errors.includes("website") ? t("feWebsite") : undefined}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Instagram" optional={opt} maxLength={100} placeholder={t("handlePh")} value={s.instagram} onChange={(e) => set({ instagram: e.target.value })} />
          <Input label="TikTok" optional={opt} maxLength={100} placeholder={t("handlePh")} value={s.tiktok} onChange={(e) => set({ tiktok: e.target.value })} />
          <Input label="Facebook" optional={opt} maxLength={100} placeholder={t("facebookPh")} value={s.facebook} onChange={(e) => set({ facebook: e.target.value })} />
        </div>
      </Section>
    </>
  );
}
