"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, Input, Select, Textarea } from "@/ui";
import { CONTACT } from "../config";
import { FormAlert, useFieldError } from "../forms/FormAlert";
import { fieldErrorsOf, newIdempotencyKey, type FieldErrors, type FormResult } from "../forms/result";
import { sendSupportRequest } from "./actions";
import { SUPPORT_TOPICS, type Audience, type SupportTopic } from "./faq";
import { supportSchema } from "./schema";

type Fields = { email: string; topic: SupportTopic; bookingRef: string; message: string };
const EMPTY: Fields = { email: "", topic: "tickets_bookings", bookingRef: "", message: "" };

/** Help "Still stuck?" form → route 226. */
export function ContactForm({ audience }: { audience: Audience }) {
  const t = useT("help");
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
    const input = { ...f, audience, locale, key };
    const check = supportSchema.safeParse(input);
    if (!check.success) {
      setErrors(fieldErrorsOf(check.error));
      setResult({ ok: false, reason: "invalid", fieldErrors: {} });
      return;
    }
    start(async () => {
      const r = await sendSupportRequest(input).catch((): FormResult => ({ ok: false, reason: "unavailable" }));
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
        <h3 className="m-0 text-[22px] font-extrabold">{t("sentH")}</h3>
        <p className="m-0 text-muted">{t("sentP")}</p>
        {result.reference ? <p className="m-0 text-sm font-bold text-ink">{t("sentRef", { ref: result.reference })}</p> : null}
        <Button
          variant="secondary"
          onClick={() => {
            setF(EMPTY);
            setKey(newIdempotencyKey());
            setResult(null);
          }}
        >
          {t("another")}
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3 rounded-card bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7">
      <Input label={t("email")} type="email" autoComplete="email" required value={f.email} onChange={(e) => set("email", e.target.value)} error={fieldError(errors.email)} />
      <Select label={t("topic")} required value={f.topic} onChange={(e) => set("topic", e.target.value as SupportTopic)} error={fieldError(errors.topic)}>
        {SUPPORT_TOPICS.map((tp) => (
          <option key={tp} value={tp}>
            {t(`topic_${tp}_label`)}
          </option>
        ))}
      </Select>
      <Input
        label={t("ref")}
        optional={ts("optional")}
        placeholder={t("refPh")}
        autoCapitalize="characters"
        value={f.bookingRef}
        onChange={(e) => set("bookingRef", e.target.value)}
        error={fieldError(errors.bookingRef)}
      />
      <Textarea label={t("msg")} required rows={4} maxLength={5000} value={f.message} onChange={(e) => set("message", e.target.value)} error={fieldError(errors.message)} />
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
