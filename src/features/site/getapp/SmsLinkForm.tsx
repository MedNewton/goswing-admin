"use client";

import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, cn } from "@/ui";
import { FormAlert, useFieldError } from "../forms/FormAlert";
import { newIdempotencyKey, type FormResult } from "../forms/result";
import { sendAppLinkSms } from "./actions";

/** "Get the link by text" card on /app (route 224). */
export function SmsLinkForm() {
  const t = useT("getApp");
  const locale = useLocale();
  const fieldError = useFieldError();
  const [phone, setPhone] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [result, setResult] = useState<FormResult | null>(null);
  const [pending, start] = useTransition();
  const sent = result?.ok === true;
  const phoneError = result && !result.ok && result.reason === "invalid" ? fieldError(result.fieldErrors.phone) : undefined;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) {
      setResult({ ok: false, reason: "invalid", fieldErrors: { phone: "required" } });
      return;
    }
    start(async () => {
      const r = await sendAppLinkSms({ phone, locale, key }).catch((): FormResult => ({ ok: false, reason: "unavailable" }));
      setResult(r);
    });
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-5 rounded-card bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7">
      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
        <h2 className="m-0 text-2xl font-extrabold">{t("smsTitle")}</h2>
        <p className="m-0 leading-relaxed text-muted">{t("smsText")}</p>
      </div>
      {sent ? (
        <div role="status" className="flex flex-[0_1_auto] flex-wrap items-center gap-3">
          <span className="font-extrabold text-success">{t("sentText")}</span>
          <Button
            variant="secondary"
            onClick={() => {
              setPhone("");
              setKey(newIdempotencyKey());
              setResult(null);
            }}
          >
            {t("sendAnother")}
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-[0_1_460px]">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="sms-phone">
              {t("phoneLabel")}
            </label>
            <input
              id="sms-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (result) setResult(null);
              }}
              placeholder={t("phonePlaceholder")}
              aria-invalid={phoneError ? true : undefined}
              aria-describedby={phoneError ? "sms-phone-error" : undefined}
              className={cn(
                "h-[52px] min-w-0 flex-1 rounded-full border-[1.5px] bg-surface px-[18px] text-base text-ink outline-none focus:border-brand focus:shadow-[var(--shadow-focus)]",
                phoneError ? "border-danger" : "border-line",
              )}
            />
            <Button type="submit" size="lg" loading={pending} className="h-[52px]">
              {t("send")}
            </Button>
          </div>
          {phoneError ? (
            <p id="sms-phone-error" role="alert" className="m-0 px-2 text-xs font-bold text-danger">
              {phoneError}
            </p>
          ) : null}
          {result && !result.ok && result.reason !== "invalid" ? <FormAlert result={result} /> : null}
        </form>
      )}
    </section>
  );
}
