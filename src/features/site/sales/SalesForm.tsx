"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, ButtonLink, Input, Select, Textarea, cn } from "@/ui";
import { CONTACT } from "../config";
import { FormAlert, useFieldError } from "../forms/FormAlert";
import { fieldErrorsOf, newIdempotencyKey, type FieldErrors, type FormResult } from "../forms/result";
import { sendSalesLead } from "./actions";
import { EVENTS_PER_MONTH, PARTNER_TYPES, salesSchema, type EventsPerMonth, type PartnerType } from "./schema";

type Fields = {
  partnerType: PartnerType;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  organizationName: string;
  city: string;
  eventsPerMonth: EventsPerMonth | "";
  message: string;
};

const EPM_KEY = { "1-4": "epm_1_4", "5-10": "epm_5_10", "11-30": "epm_11_30", "30+": "epm_30" } as const;
const ORG_KEY = { venue: "orgVenue", organizer: "orgOrganizer", other: "orgOther" } as const;
const TYPE_KEY = {
  venue: ["type_venue_label", "type_venue_hint"],
  organizer: ["type_organizer_label", "type_organizer_hint"],
  other: ["type_other_label", "type_other_hint"],
} as const;

/** Talk to sales form → route 225. `initialType` comes from `?type=`. */
export function SalesForm({ initialType }: { initialType: PartnerType }) {
  const t = useT("sales");
  const ts = useT("site");
  const locale = useLocale();
  const fieldError = useFieldError();
  const empty: Fields = { partnerType: initialType, firstName: "", lastName: "", email: "", phone: "", organizationName: "", city: "", eventsPerMonth: "", message: "" };
  const [f, setF] = useState<Fields>(empty);
  const [key, setKey] = useState(newIdempotencyKey);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<FormResult | null>(null);
  const [pending, start] = useTransition();

  const set = <K extends keyof Fields>(name: K, value: Fields[K]) => {
    setF((cur) => ({ ...cur, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = { ...f, locale, key, source: "talk-to-sales" };
    const check = salesSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrorsOf(check.error));
      setResult({ ok: false, reason: "invalid", fieldErrors: {} });
      return;
    }
    start(async () => {
      const r = await sendSalesLead(input).catch((): FormResult => ({ ok: false, reason: "unavailable" }));
      if (!r.ok && r.reason === "invalid") setErrors(r.fieldErrors);
      setResult(r);
    });
  }

  if (result?.ok) {
    return (
      <div role="status" className="flex flex-col items-start gap-3 rounded-card bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7">
        <span aria-hidden className="flex size-[52px] items-center justify-center rounded-full bg-success-soft text-2xl text-success">
          ✓
        </span>
        <h2 className="m-0 text-[22px] font-extrabold">{t("sentH")}</h2>
        <p className="m-0 text-muted">{t("sentP")}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={f.partnerType === "other" ? "/signup" : `/signup?type=${f.partnerType}`}>{t("createAccount")}</ButtonLink>
          <Button
            variant="secondary"
            onClick={() => {
              setF(empty);
              setKey(newIdempotencyKey());
              setResult(null);
            }}
          >
            {t("another")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7">
      <h2 className="m-0 text-[22px] font-extrabold">{t("formTitle")}</h2>
      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-extrabold">{t("typeLegend")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {PARTNER_TYPES.map((pt) => {
            const checked = f.partnerType === pt;
            return (
              <label
                key={pt}
                className={cn(
                  "flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-field border-[1.5px] px-4 py-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand",
                  checked ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <input type="radio" name="partnerType" value={pt} checked={checked} onChange={() => set("partnerType", pt)} className="sr-only" />
                <span className="font-extrabold">{t(TYPE_KEY[pt][0])}</span>
                <span className="text-[13px] leading-snug text-muted">{t(TYPE_KEY[pt][1])}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t("firstName")} autoComplete="given-name" required maxLength={80} value={f.firstName} onChange={(e) => set("firstName", e.target.value)} error={fieldError(errors.firstName)} />
        <Input label={t("lastName")} autoComplete="family-name" required maxLength={80} value={f.lastName} onChange={(e) => set("lastName", e.target.value)} error={fieldError(errors.lastName)} />
        <Input label={t("email")} type="email" autoComplete="email" required value={f.email} onChange={(e) => set("email", e.target.value)} error={fieldError(errors.email)} />
        <Input
          label={t("phone")}
          optional={ts("optional")}
          hint={t("phoneHint")}
          type="tel"
          autoComplete="tel"
          value={f.phone}
          onChange={(e) => set("phone", e.target.value)}
          error={fieldError(errors.phone)}
        />
        <Input
          label={t(ORG_KEY[f.partnerType])}
          autoComplete="organization"
          required
          maxLength={120}
          value={f.organizationName}
          onChange={(e) => set("organizationName", e.target.value)}
          error={fieldError(errors.organizationName)}
        />
        <Input label={t("city")} autoComplete="address-level2" required maxLength={80} value={f.city} onChange={(e) => set("city", e.target.value)} error={fieldError(errors.city)} />
      </div>
      <Select
        label={t("eventsPerMonth")}
        required
        value={f.eventsPerMonth}
        onChange={(e) => set("eventsPerMonth", e.target.value as EventsPerMonth)}
        error={fieldError(errors.eventsPerMonth)}
      >
        <option value="" disabled>
          {t("eventsPh")}
        </option>
        {EVENTS_PER_MONTH.map((v) => (
          <option key={v} value={v}>
            {t(EPM_KEY[v])}
          </option>
        ))}
      </Select>
      <Textarea
        label={t("message")}
        optional={ts("optional")}
        placeholder={t("messagePh")}
        rows={4}
        maxLength={5000}
        value={f.message}
        onChange={(e) => set("message", e.target.value)}
        error={fieldError(errors.message)}
      />
      <FormAlert result={result} />
      <Button type="submit" size="lg" loading={pending} className="self-start">
        {t("send")}
      </Button>
      <p className="m-0 text-xs leading-normal text-muted">
        {t("privacy1")} <a href={`mailto:${CONTACT.privacy}`}>{CONTACT.privacy}</a> · <Link href="/legal/privacy">{t("privacyLink")}</Link>
      </p>
    </form>
  );
}
