"use client";

import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, Checkbox, Input, Select, Textarea } from "@/ui";
import { FormAlert, useFieldError } from "../forms/FormAlert";
import { fieldErrorsOf, newIdempotencyKey, type FieldErrors, type FormResult } from "../forms/result";
import { sendContentReport } from "./actions";
import { REPORT_CATEGORIES, reportSchema, type ReportCategory } from "./reportSchema";

type Fields = { contentRef: string; category: ReportCategory | ""; explanation: string; reporterName: string; reporterEmail: string; goodFaith: boolean };
const EMPTY: Fields = { contentRef: "", category: "", explanation: "", reporterName: "", reporterEmail: "", goodFaith: false };

/** DSA art. 16 notice form on the "Report content" document → route 227. */
export function ReportForm() {
  const t = useT("legal");
  const ts = useT("site");
  const locale = useLocale();
  const fieldError = useFieldError();
  const [f, setF] = useState<Fields>(EMPTY);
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
    const input = { ...f, category: f.category || undefined, locale, key };
    const check = reportSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrorsOf(check.error));
      setResult({ ok: false, reason: "invalid", fieldErrors: {} });
      return;
    }
    start(async () => {
      const r = await sendContentReport(input).catch((): FormResult => ({ ok: false, reason: "unavailable" }));
      if (!r.ok && r.reason === "invalid") setErrors(r.fieldErrors);
      setResult(r);
    });
  }

  return (
    <form noValidate onSubmit={submit} className="mt-1.5 flex flex-col gap-3.5 rounded-[24px] bg-bg p-5 sm:p-6 print:hidden">
      <h2 className="m-0 text-xl font-extrabold">{t("rfTitle")}</h2>
      {result?.ok ? (
        <div role="status" className="flex flex-col items-start gap-3">
          <p className="m-0 rounded-tile bg-success-soft p-4 font-extrabold leading-normal text-success">
            {result.reference ? t("rfSent", { ref: result.reference }) : t("rfSentNoRef")}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setF(EMPTY);
              setKey(newIdempotencyKey());
              setResult(null);
            }}
          >
            {t("rfAnother")}
          </Button>
        </div>
      ) : (
        <>
          <Input label={t("rfLink")} required placeholder={t("rfLinkPh")} value={f.contentRef} onChange={(e) => set("contentRef", e.target.value)} error={fieldError(errors.contentRef)} />
          <Select label={t("rfCat")} required value={f.category} onChange={(e) => set("category", e.target.value as ReportCategory | "")} error={fieldError(errors.category)}>
            <option value="">{t("rfCatPick")}</option>
            {REPORT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`cat_${c}_label`)}
              </option>
            ))}
          </Select>
          <Textarea label={t("rfWhy")} required rows={5} maxLength={5000} value={f.explanation} onChange={(e) => set("explanation", e.target.value)} error={fieldError(errors.explanation)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label={t("rfName")} optional={ts("optional")} autoComplete="name" value={f.reporterName} onChange={(e) => set("reporterName", e.target.value)} error={fieldError(errors.reporterName)} />
            <Input
              label={t("rfEmail")}
              type="email"
              autoComplete="email"
              required={f.category === "intellectual_property"}
              hint={t("rfEmailHint")}
              value={f.reporterEmail}
              onChange={(e) => set("reporterEmail", e.target.value)}
              error={fieldError(errors.reporterEmail)}
            />
          </div>
          <Checkbox checked={f.goodFaith} onChange={(v) => set("goodFaith", v)} label={t("rfOk")} />
          {errors.goodFaith ? (
            <p role="alert" className="m-0 text-xs font-bold text-danger">
              {t("rfOkError")}
            </p>
          ) : null}
          <FormAlert result={result} />
          <Button type="submit" size="lg" loading={pending} className="self-start">
            {t("rfSend")}
          </Button>
        </>
      )}
    </form>
  );
}
