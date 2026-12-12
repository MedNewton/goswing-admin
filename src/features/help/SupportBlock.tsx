"use client";

import { useState } from "react";
import { LifeBuoy, Mail } from "lucide-react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Select, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { Notice } from "@/ui/States";
import { sendSupportRequestAction } from "./actions";
import { SUPPORT_TOPICS, type SupportTopic } from "./content";

export const SUPPORT_EMAIL = "partners@gooswing.com";

const TOPIC_LABEL = {
  tickets_bookings: "topicTickets",
  payments_payouts: "topicPayments",
  door_checkin: "topicDoor",
  my_account: "topicAccount",
  other: "topicElse",
} as const satisfies Record<SupportTopic, string>;

/** "Still need help?" block with email + contact form (route 255, route 226 fallback). */
export function SupportBlock({ email }: { email: string | null }) {
  const t = useT("wsHelp");
  const [open, setOpen] = useState(false);
  return (
    <Card className="sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3.5">
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-tile bg-brand-soft text-brand-ink">
          <LifeBuoy size={21} strokeWidth={2.2} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-lg font-extrabold tracking-[-0.01em] text-ink">{t("supportTitle")}</h2>
          <p className="m-0 text-sm text-muted">{t("supportBody")}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-line bg-surface px-[18px] text-sm font-extrabold text-ink no-underline hover:border-line-strong hover:bg-bg">
          <Mail size={16} aria-hidden />
          {t("emailUs")}
        </a>
        <Button onClick={() => setOpen(true)}>{t("contactSupport")}</Button>
      </div>
      {open ? <ContactSupportModal email={email} onClose={() => setOpen(false)} /> : null}
    </Card>
  );
}

function diagnosticsText() {
  return [`Page: ${window.location.pathname}`, `Browser: ${navigator.userAgent}`, `Screen: ${window.innerWidth}×${window.innerHeight}`].join("\n").slice(0, 500);
}

function ContactSupportModal({ email, onClose }: { email: string | null; onClose: () => void }) {
  const t = useT("wsHelp");
  const [topic, setTopic] = useState<SupportTopic>("other");
  const [message, setMessage] = useState("");
  const [diagnostics, setDiagnostics] = useState(true);
  const [key] = useState(() => crypto.randomUUID());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ reference: string | null } | null>(null);

  async function send() {
    if (message.trim() === "") {
      setError(t("err_validation_failed"));
      return;
    }
    setPending(true);
    setError(null);
    const r = await sendSupportRequestAction({ topic, message, diagnostics: diagnostics ? diagnosticsText() : undefined, idempotencyKey: key });
    setPending(false);
    if (r.ok) {
      setSent(r.data);
      return;
    }
    setError(
      r.code === "missing"
        ? t("err_missing", { email: SUPPORT_EMAIL })
        : r.code === "validation_failed"
          ? t("err_validation_failed")
          : r.code === "rate_limited"
            ? t("err_rate_limited")
            : t("err_generic"),
    );
  }

  if (sent) {
    return (
      <Modal open onClose={onClose} title={t("contactSupport")} closeLabel={t("close")} footer={<Button onClick={onClose}>{t("close")}</Button>}>
        <Notice tone="success">{sent.reference ? t("sent", { ref: sent.reference }) : t("sentNoRef")}</Notice>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t("contactSupport")}
      sub={email ? t("contactSub", { email }) : t("contactSubNoEmail")}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>{t("cancel")}</Button>
          <Button onClick={() => void send()} loading={pending}>{t("send")}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Select label={t("topic")} value={topic} onChange={(e) => setTopic(e.target.value as SupportTopic)}>
          {SUPPORT_TOPICS.map((x) => (
            <option key={x} value={x}>{t(TOPIC_LABEL[x])}</option>
          ))}
        </Select>
        <Textarea label={t("message")} placeholder={t("messagePlaceholder")} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={5000} counter required rows={6} />
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={diagnostics} onChange={(e) => setDiagnostics(e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-brand" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-bold text-ink">{t("diagnostics")}</span>
            <span className="text-xs text-muted">{t("diagnosticsHint")}</span>
          </span>
        </label>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </Modal>
  );
}
