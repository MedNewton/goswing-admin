"use client";

import { Check, MapPinned, Store, UserRound } from "lucide-react";
import { useT } from "@/i18n/client";
import { Avatar } from "@/ui/Avatar";
import { Input } from "@/ui/Field";
import { cn } from "@/ui/cn";
import type { PartnerKind } from "./model";
import { GroupLabel, Section, SegPick, UploadButton, outlineBtn, removeBtn, type StepProps } from "./parts";

/** Step 1 · account type (venue or organizer). */
export function StepKind({ s, set }: StepProps) {
  const t = useT("onboarding");
  const kinds: { id: PartnerKind; title: string; desc: string; points: string[] }[] = [
    { id: "venue", title: t("kindVenueTitle"), desc: t("kindVenueDesc"), points: [t("kindVenueP1"), t("kindVenueP2"), t("kindVenueP3")] },
    { id: "organizer", title: t("kindOrgTitle"), desc: t("kindOrgDesc"), points: [t("kindOrgP1"), t("kindOrgP2"), t("kindOrgP3")] },
  ];
  return (
    <>
      <div role="radiogroup" aria-label={t("kindAria")} className="grid gap-4 md:grid-cols-2">
        {kinds.map((k) => {
          const on = s.kind === k.id;
          return (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set({ kind: k.id })}
              className={cn(
                "flex min-w-0 flex-col rounded-card border-[2.5px] bg-surface p-5 text-left text-ink transition-shadow sm:p-6",
                on ? "border-brand shadow-[0_12px_32px_rgba(91,54,242,0.18)]" : "border-transparent shadow-[0_4px_16px_rgba(20,18,31,0.05)] hover:border-line",
              )}
            >
              <span className="flex items-start justify-between">
                <span aria-hidden className={cn("flex size-14 items-center justify-center rounded-[18px]", k.id === "venue" ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand-ink")}>
                  {k.id === "venue" ? <Store size={26} /> : <MapPinned size={26} />}
                </span>
                <span aria-hidden className={cn("size-6 rounded-full", on ? "border-[7px] border-brand" : "border-2 border-line-strong")} />
              </span>
              <span className="mt-[18px] block text-[20px] font-extrabold sm:text-[22px]">{k.title}</span>
              <span className="mt-1.5 block leading-relaxed text-muted">{k.desc}</span>
              <span className="mt-3.5 flex flex-col gap-1.5">
                {k.points.map((p) => (
                  <span key={p} className="flex gap-2 text-sm">
                    <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden />
                    <span className="min-w-0">{p}</span>
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="rounded-[18px] bg-brand-soft px-4 py-3.5 text-sm leading-relaxed text-brand-ink">{t("kindBoth")}</div>
    </>
  );
}

/** Step 2 · the user's own profile. */
export function StepProfile({ s, set, errors, loginEmail }: StepProps & { loginEmail: string }) {
  const t = useT("onboarding");
  return (
    <Section icon={<UserRound size={22} />} eyebrow={t("profileEyebrow")} title={t("profileTitle")} sub={t("profileSub")}>
      <div className="flex flex-wrap items-center gap-[18px]">
        <Avatar name={s.displayName || "?"} src={s.avatarUrl || null} size={96} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <UploadButton kind="avatar" className={outlineBtn} onUploaded={([u]) => u && set({ avatarUrl: u })}>
              {s.avatarUrl ? t("changePicture") : t("uploadPicture")}
            </UploadButton>
            {s.avatarUrl ? (
              <button type="button" className={removeBtn} onClick={() => set({ avatarUrl: "" })}>
                {t("remove")}
              </button>
            ) : null}
          </div>
          <span className="text-[13px] text-muted">{t("pictureHint")}</span>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={t("fullName")}
          required
          autoComplete="name"
          maxLength={120}
          placeholder={t("fullNamePh")}
          value={s.displayName}
          onChange={(e) => set({ displayName: e.target.value })}
          error={errors.includes("displayName") ? t("feDisplayName") : undefined}
        />
        <Input label={t("role")} optional={t("optional")} maxLength={100} placeholder={t("rolePh")} value={s.occupation} onChange={(e) => set({ occupation: e.target.value })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t("personalPhone")} optional={t("optional")} type="tel" autoComplete="tel" maxLength={40} placeholder={t("phonePh")} value={s.phone} onChange={(e) => set({ phone: e.target.value })} />
        <Input label={t("loginEmail")} type="email" value={loginEmail} readOnly disabled hint={t("loginEmailHint")} />
      </div>
      <div className="flex flex-col gap-2">
        <GroupLabel label={t("wsLanguage")} />
        <SegPick
          label={t("wsLanguage")}
          value={s.language}
          onChange={(v) => set({ language: v })}
          options={[
            { value: "fr", label: t("langFr") },
            { value: "en", label: t("langEn") },
          ]}
        />
      </div>
    </Section>
  );
}
