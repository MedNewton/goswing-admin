"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Input, Select } from "@/ui/Field";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { saveLegalInfoAction, type LegalInput } from "./actions";
import { errKey } from "./shared";
import type { LegalInfo } from "./types";

const COUNTRIES = ["FR", "MA", "BE", "CH", "LU", "MC", "ES", "IT", "PT", "DE", "NL", "GB"];

type Field = "legalName" | "registrationNumber" | "line1" | "postalCode" | "city" | "countryCode" | "vatNumber" | "tin" | "dateOfBirth" | "certified";

/** "Legal information" + DAC7 (route 237). TIN and date of birth stay optional in test mode. */
export function LegalForm({ initial, kind, disabled, timeZone }: { initial: LegalInfo | null; kind: "venue" | "organizer"; disabled: boolean; timeZone?: string }) {
  const t = useT("wsVerification");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [v, setV] = useState<Omit<LegalInput, "certified">>({
    legalStatus: initial?.legalStatus ?? "professional",
    legalName: initial?.legalName ?? "",
    registrationNumber: initial?.registrationNumber ?? "",
    line1: initial?.line1 ?? "",
    postalCode: initial?.postalCode ?? "",
    city: initial?.city ?? "",
    countryCode: initial?.countryCode ?? "FR",
    vatNumber: initial?.vatNumber ?? "",
    tin: initial?.tin ?? "",
    dateOfBirth: initial?.dateOfBirth ?? "",
  });
  const [certified, setCertified] = useState(!!initial?.certifiedAt);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const individual = v.legalStatus === "individual";
  const kindWord = kind === "venue" ? t("kindVenue") : t("kindOrg");

  const set = (patch: Partial<typeof v>) => {
    setV((cur) => ({ ...cur, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k as Field];
      return next;
    });
  };

  const regionNames = (() => {
    try {
      return new Intl.DisplayNames([locale], { type: "region" });
    } catch {
      return null;
    }
  })();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (disabled) return;
    const errs: Partial<Record<Field, string>> = {};
    if (v.legalName.trim().length < 2) errs.legalName = t("feRequired");
    if (!individual && !v.registrationNumber.trim()) errs.registrationNumber = t("feRequired");
    if (!v.line1.trim()) errs.line1 = t("feRequired");
    if (!v.postalCode.trim()) errs.postalCode = t("feRequired");
    if (!v.city.trim()) errs.city = t("feRequired");
    if (!certified) errs.certified = t("feCertify");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const r = await saveLegalInfoAction({ ...v, certified });
    setBusy(false);
    if (r.ok) {
      toast(t("legalSaved"), "success");
      router.refresh();
      return;
    }
    if (r.code === "validation" && r.fields?.length) {
      const next: Partial<Record<Field, string>> = {};
      for (const f of r.fields) {
        const key = (f.startsWith("legalAddress.") ? f.slice("legalAddress.".length) : f) as Field;
        next[key] = t("feInvalid");
      }
      setErrors(next);
    }
    toast(t(errKey(r.code)), "danger");
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("legalEyebrow")}</span>
        <h2 className="m-0 text-lg font-extrabold text-ink">{t("legalTitle")}</h2>
        <p className="m-0 text-sm text-muted">{t("legalSub")}</p>
      </div>
      <fieldset disabled={disabled} className="m-0 flex min-w-0 flex-col gap-4 border-none p-0">
        <div role="radiogroup" aria-label={t("legalStatusAria")} className="flex flex-wrap gap-2">
          {(["professional", "individual"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={v.legalStatus === s}
              onClick={() => set({ legalStatus: s, dateOfBirth: s === "professional" ? "" : v.dateOfBirth })}
              className={cn(
                "h-11 whitespace-nowrap rounded-full border-[1.5px] px-[18px] text-sm font-extrabold transition-colors disabled:opacity-60",
                v.legalStatus === s ? "border-brand bg-brand-soft text-brand-ink" : "border-line-strong bg-surface text-ink",
              )}
            >
              {s === "professional" ? t("professional") : t("individual")}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={individual ? t("legalNameIndividual") : t("legalName")}
            required
            maxLength={200}
            placeholder={individual ? "" : kind === "venue" ? t("legalNamePhVenue") : t("legalNamePhOrg")}
            value={v.legalName}
            onChange={(e) => set({ legalName: e.target.value })}
            error={errors.legalName}
          />
          <Input
            label={t("regNumber")}
            required={!individual}
            optional={individual ? t("optional") : undefined}
            maxLength={30}
            inputMode={v.countryCode === "FR" ? "numeric" : undefined}
            placeholder={v.countryCode === "FR" ? t("regNumberPh") : ""}
            value={v.registrationNumber}
            onChange={(e) => set({ registrationNumber: e.target.value })}
            error={errors.registrationNumber}
          />
        </div>
        <Input label={t("legalAddress")} required autoComplete="street-address" maxLength={300} placeholder={t("line1Ph")} value={v.line1} onChange={(e) => set({ line1: e.target.value })} error={errors.line1} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label={t("postalCode")} required autoComplete="postal-code" maxLength={20} value={v.postalCode} onChange={(e) => set({ postalCode: e.target.value })} error={errors.postalCode} />
          <Input label={t("city")} required autoComplete="address-level2" maxLength={120} value={v.city} onChange={(e) => set({ city: e.target.value })} error={errors.city} />
          <Select label={t("country")} value={v.countryCode} onChange={(e) => set({ countryCode: e.target.value })} error={errors.countryCode}>
            {(COUNTRIES.includes(v.countryCode) ? COUNTRIES : [v.countryCode, ...COUNTRIES]).map((c) => (
              <option key={c} value={c}>
                {regionNames?.of(c) ?? c}
              </option>
            ))}
          </Select>
        </div>
        {!individual ? (
          <Input label={t("vat")} optional={t("optional")} maxLength={20} placeholder={t("vatPh")} value={v.vatNumber} onChange={(e) => set({ vatNumber: e.target.value })} error={errors.vatNumber} />
        ) : null}
        <div className="flex flex-col gap-3 rounded-panel bg-bg p-4">
          <div className="flex flex-col gap-0.5">
            <b className="text-sm text-ink">{t("dac7Title")}</b>
            <span className="text-[13px] text-muted">{t("dac7Hint")}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t("tin")} optional={t("optional")} maxLength={30} placeholder={v.countryCode === "FR" ? t("tinPh") : ""} value={v.tin} onChange={(e) => set({ tin: e.target.value })} error={errors.tin} />
            {individual ? (
              <Input label={t("dob")} optional={t("optional")} type="date" value={v.dateOfBirth} onChange={(e) => set({ dateOfBirth: e.target.value })} error={errors.dateOfBirth} />
            ) : null}
          </div>
        </div>
        <label className={cn("flex items-start gap-3 rounded-tile p-3 text-sm leading-relaxed", errors.certified ? "bg-danger-soft" : "")}>
          <input
            type="checkbox"
            checked={certified}
            onChange={(e) => {
              setCertified(e.target.checked);
              setErrors((x) => ({ ...x, certified: undefined }));
            }}
            className="mt-0.5 size-5 shrink-0 accent-brand"
          />
          <span>{t("certify", { kind: kindWord })}</span>
        </label>
        {errors.certified ? (
          <p role="alert" className="m-0 -mt-2 text-xs font-bold text-danger">
            {errors.certified}
          </p>
        ) : null}
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {initial?.certifiedAt ? (
          <span className="flex items-center gap-1.5 text-[13px] font-bold text-success">
            <CheckCircle2 size={16} aria-hidden />
            {initial.certifiedBy
              ? t("certifiedLine", { name: initial.certifiedBy, date: formatDate(initial.certifiedAt, "dayShort", locale, timeZone) })
              : t("certifiedLineNoName", { date: formatDate(initial.certifiedAt, "dayShort", locale, timeZone) })}
          </span>
        ) : (
          <span />
        )}
        {!disabled ? (
          <Button type="submit" variant="dark" loading={busy}>
            {t("saveLegal")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
