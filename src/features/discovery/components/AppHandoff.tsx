"use client";

import { Smartphone } from "lucide-react";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, Input, Modal, Notice, type ButtonVariant } from "@/ui";
import { sendAppLinkSms, type SmsResult } from "../actions";
import { QrCode } from "./QrCode";
import { StoreBadges } from "./StoreBadges";

export type AppIntent = "save" | "follow" | "vote" | "suggest" | "friends" | "open";

type SmsTarget = { eventSlug?: string; ticketTypeId?: string; quantity?: number };

/**
 * "Open GooSwing in the app" (§ C.10): QR of the deep link, store badges and
 * "Text me the link instead" (route 224, not deployed yet → friendly notice).
 */
export function AppHandoffDialog({ open, onClose, title, body, deepLink, summary, sms }: { open: boolean; onClose: () => void; title: string; body: ReactNode; deepLink: string; summary?: ReactNode; sms?: SmsTarget }) {
  const t = useT("explore");
  const tc = useT("common");
  const locale = useLocale();
  const [smsOpen, setSmsOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<SmsResult | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) {
      setResult({ ok: false, code: "invalid_phone", message: "" });
      return;
    }
    start(async () => {
      try {
        setResult(await sendAppLinkSms({ phone, locale, ...sms }));
      } catch {
        setResult({ ok: false, code: "error", message: "" });
      }
    });
  };

  const close = () => {
    setSmsOpen(false);
    setResult(null);
    onClose();
  };

  const error =
    result && !result.ok
      ? { invalid_phone: t("smsInvalid"), missing: t("smsMissing"), rate_limited: t("smsRateLimited"), unsupported_country: t("smsCountry"), error: t("smsError") }[result.code]
      : null;

  return (
    <Modal open={open} onClose={close} title={title} closeLabel={tc("close")}>
      {summary}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <QrCode value={deepLink} label={t("qrAlt")} size={132} className="border border-line-soft" />
        <p className="m-0 text-sm leading-relaxed text-muted">{body}</p>
      </div>
      <StoreBadges />
      <a href={deepLink} className="inline-flex min-h-11 items-center gap-2 text-sm font-extrabold sm:hidden">
        <Smartphone size={16} aria-hidden />
        {t("openOnPhone")}
      </a>
      {!smsOpen ? (
        <button type="button" onClick={() => setSmsOpen(true)} className="min-h-11 self-start border-none bg-transparent p-0 text-sm font-extrabold text-brand-ink underline-offset-4 hover:underline">
          {t("textMe")}
        </button>
      ) : result?.ok ? (
        <Notice tone="success" title={t("smsSent")} />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <Input
              label={t("phone")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t("phonePh")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={result?.ok === false && result.code === "invalid_phone" ? t("smsInvalid") : undefined}
              fieldClassName="flex-1"
            />
            <Button type="submit" loading={pending} className="sm:mb-0">
              {t("sendLink")}
            </Button>
          </div>
          <p className="m-0 text-xs leading-relaxed text-muted">{t("phoneHint")}</p>
          {error && result?.ok === false && result.code !== "invalid_phone" ? <Notice tone={result.code === "missing" ? "info" : "danger"}>{error}</Notice> : null}
        </form>
      )}
    </Modal>
  );
}

/**
 * A Save / Follow / Vote / Suggest button for anonymous visitors: opens the
 * hand-off dialog instead of toggling anything locally.
 */
export function AppActionButton({
  intent,
  name,
  deepLink,
  children,
  variant = "secondary",
  size = "md",
  className,
  icon,
  ariaLabel,
  sms,
  unstyled,
}: {
  intent: AppIntent;
  name?: string;
  deepLink: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  className?: string;
  icon?: ReactNode;
  ariaLabel?: string;
  sms?: SmsTarget;
  /** Render a bare <button> with `className` only (icon buttons on photos). */
  unstyled?: boolean;
}) {
  const t = useT("explore");
  const [open, setOpen] = useState(false);
  const body = intent === "open" ? t("appBody") : t(`intent_${intent}`, { name: name ?? "" });
  return (
    <>
      {unstyled ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={ariaLabel} aria-haspopup="dialog" className={className}>
          {children}
        </button>
      ) : (
        <Button variant={variant} size={size} icon={icon} onClick={() => setOpen(true)} aria-label={ariaLabel} aria-haspopup="dialog" className={className}>
          {children}
        </Button>
      )}
      <AppHandoffDialog open={open} onClose={() => setOpen(false)} title={t("appTitle")} body={body} deepLink={deepLink} sms={sms} />
    </>
  );
}
