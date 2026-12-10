"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, FileSignature } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { Notice } from "@/ui/States";
import { useToast } from "@/ui/Toast";
import { LEGAL_PARTNER_URL } from "../onboarding/links";
import { signAgreementAction, signedPdfAction } from "./actions";
import { errKey } from "./shared";
import type { AgreementMeta, Verification } from "./types";

type Props = {
  meta: AgreementMeta | null;
  agreement: Verification["agreement"] | null;
  legalName: string | null;
  signerDefault: string;
  role: "owner" | "admin" | "member";
  /** Route 234 missing: show the agreement, but signing can't happen yet. */
  unavailable: boolean;
  /** Partner time zone for the dates shown. */
  timeZone?: string;
};

/** "Partner agreement" card + read & sign dialog (routes 238, 239, 240). */
export function Agreement({ meta, agreement, legalName, signerDefault, role, unavailable, timeZone }: Props) {
  const t = useT("wsVerification");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(signerDefault);
  const [title, setTitle] = useState(role === "owner" ? t("roleOwner") : t("roleAdmin"));
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState<"sign" | "pdf" | null>(null);
  const [version, setVersion] = useState(agreement?.currentVersion ?? meta?.version ?? null);
  const close = useCallback(() => setOpen(false), []);

  const sig = agreement?.signature ?? null;
  const signed = !!sig && !!agreement?.signedVersion && agreement.signedVersion === agreement.currentVersion && !agreement.mustAccept;
  const party = legalName ?? t("agrYourCompany");
  const effective = agreement?.effectiveAt ?? meta?.effectiveAt ?? null;
  const metaLine = [
    version ? (effective ? t("agrMetaDate", { version, date: formatDate(effective, "dayShort", locale, timeZone) }) : t("agrMeta", { version })) : null,
    meta?.sectionCount ? t("agrSections", { count: meta.sectionCount }) : null,
    meta?.readingMinutes ? t("agrMinutes", { count: meta.readingMinutes }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  async function sign() {
    if (!version || !accepted || name.trim().length < 2 || !title.trim()) return;
    setBusy("sign");
    const r = await signAgreementAction({ version, lang: locale, signerName: name, signerTitle: title, accepted });
    setBusy(null);
    if (r.ok) {
      toast(t("signedToast"), "success");
      setOpen(false);
      router.refresh();
      return;
    }
    if (r.code === "outdated" && r.current) {
      setVersion(r.current);
      setAccepted(false);
    }
    toast(t(errKey(r.code)), "danger");
  }

  async function signedPdf() {
    setBusy("pdf");
    const r = await signedPdfAction(sig?.version ?? null);
    setBusy(null);
    if (r.ok) window.open(r.url, "_blank", "noopener,noreferrer");
    else toast(t(errKey(r.code)), "danger");
  }

  const canSign = !unavailable && !!version && !!legalName;

  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("agrEyebrow")}</span>
          <h2 className="m-0 text-lg font-extrabold text-ink">{t("agrTitle")}</h2>
          <p className="m-0 text-sm text-muted">{t("agrSub")}</p>
        </div>
        <Badge tone={signed ? "success" : "warning"}>{signed ? t("agrSigned") : agreement?.mustAccept ? t("agrNewVersion") : t("agrToSign")}</Badge>
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-w-0 flex-col gap-4 rounded-panel border-[1.5px] border-line bg-bg p-4 text-left text-ink transition-colors hover:border-brand sm:flex-row sm:items-center"
      >
        <span aria-hidden className="flex h-24 w-20 shrink-0 flex-col gap-1.5 rounded-field bg-surface p-3 shadow-[0_2px_8px_rgba(20,18,31,0.08)]">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="h-1 rounded-full bg-line" style={{ width: `${[100, 80, 92, 70, 96, 60, 84][i]}%` }} />
          ))}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <b>{t("agrDocTitle")}</b>
          {metaLine ? <span className="text-[13px] text-muted">{metaLine}</span> : null}
          <span className="text-sm text-ink-2">{t("agrBetween", { party })}</span>
          <span className="mt-1 flex flex-wrap gap-1.5">
            {[t("chipRefunds"), t("chipCheckin"), t("chipData")].map((c) => (
              <Badge key={c} tone="outline" size="sm">
                {c}
              </Badge>
            ))}
          </span>
          <span className="mt-1 text-sm font-extrabold text-brand-ink">{signed ? t("agrView") : t("agrRead")} →</span>
        </span>
      </button>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {meta?.pdfUrl ? (
          <a href={meta.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-extrabold">
            <Download size={16} aria-hidden />
            {t("downloadPdf")}
          </a>
        ) : (
          <Link href={LEGAL_PARTNER_URL} target="_blank" className="text-sm font-extrabold">
            {t("readFull")}
          </Link>
        )}
        <span className="text-[13px] text-muted">{t("downloadHint")}</span>
      </div>

      {sig?.signedAt ? (
        <div className="flex flex-wrap items-center gap-3 rounded-panel bg-success-soft p-4">
          <CheckCircle2 size={22} className="shrink-0 text-success" aria-hidden />
          <span className="flex min-w-0 flex-1 basis-[220px] flex-col">
            <b className="text-sm text-ink">{t("signedBy", { name: sig.signerName, title: sig.signerTitle, date: formatDate(sig.signedAt, "dayTime", locale, timeZone) })}</b>
            <span className="text-[13px] text-muted">{t("signedVersion", { version: sig.version })}</span>
          </span>
          {sig.signedPdfAvailable ? (
            <Button size="sm" variant="secondary" icon={<Download size={16} aria-hidden />} loading={busy === "pdf"} onClick={() => void signedPdf()}>
              {t("downloadSigned")}
            </Button>
          ) : null}
        </div>
      ) : null}

      <Modal
        open={open}
        onClose={close}
        size="lg"
        title={t("agrDocTitle")}
        sub={[metaLine, legalName].filter(Boolean).join(" · ")}
        closeLabel={t("close")}
        footer={
          signed ? (
            <Button variant="secondary" onClick={close}>
              {t("close")}
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={close}>
                {t("cancel")}
              </Button>
              <Button icon={<FileSignature size={16} aria-hidden />} loading={busy === "sign"} disabled={!canSign || !accepted || name.trim().length < 2 || !title.trim()} onClick={() => void sign()}>
                {t("signButton")}
              </Button>
            </>
          )
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-panel bg-bg p-4 text-sm">
            <span className="text-ink-2">{t("agrBetween", { party })}</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href={LEGAL_PARTNER_URL} target="_blank" className="font-extrabold">
                {t("readFull")}
              </Link>
              {meta?.pdfUrl ? (
                <a href={meta.pdfUrl} target="_blank" rel="noopener noreferrer" className="font-extrabold">
                  {t("downloadPdf")}
                </a>
              ) : null}
            </span>
            {locale === "en" ? <span className="text-[13px] text-muted">{t("frPrevails")}</span> : null}
          </div>
          {signed && sig?.signedAt ? (
            <div className="flex items-center gap-2 text-sm font-bold text-success">
              <CheckCircle2 size={18} aria-hidden />
              {t("signedBy", { name: sig.signerName, title: sig.signerTitle, date: formatDate(sig.signedAt, "dayTime", locale, timeZone) })}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <b className="text-ink">{t("signTitle")}</b>
              {unavailable ? <Notice tone="info">{t("errMissing")}</Notice> : !legalName ? <Notice tone="warning">{t("signNeedsLegal")}</Notice> : !version ? <Notice tone="warning">{t("agrUnavailable")}</Notice> : null}
              <fieldset disabled={!canSign} className="m-0 flex min-w-0 flex-col gap-3 border-none p-0">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label={t("signerName")} required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                  <Input label={t("signerTitle")} required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <label className="flex items-start gap-3 text-sm leading-relaxed">
                  <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand" />
                  <span>{t("signAccept", { party })}</span>
                </label>
                <span className="text-[13px] text-muted">{t("signProof")}</span>
              </fieldset>
            </div>
          )}
        </div>
      </Modal>
    </section>
  );
}
