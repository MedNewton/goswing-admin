"use client";

import { Copy, Download, Mail, MessageCircle, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button, Modal, Notice, useToast } from "@/ui";

export type ShareTarget = { id: string; title: string; slug: string | null; startsAt: string; status: string; sharingEnabled?: boolean };

/** Share link & QR (§ G.19): QR, link and share intents are built client-side. */
export function ShareModal({ open, onClose, event, tz }: { open: boolean; onClose: () => void; event: ShareTarget; tz: string }) {
  const t = useT("wsEvents");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const isDraft = event.status === "draft" || event.status === "scheduled";

  useEffect(() => {
    if (!open || isDraft) return;
    const u = `${window.location.origin}/events/${encodeURIComponent(event.slug ?? event.id)}`;
    setUrl(u);
    let alive = true;
    QRCode.toDataURL(u, { width: 560, margin: 1, color: { dark: "#14121F", light: "#FFFFFF" } })
      .then((d) => alive && setQr(d))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [open, isDraft, event.slug, event.id]);

  const text = t("shareText", { title: event.title, date: formatDate(event.startsAt, "dayTime", locale, tz) });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t("copied"), "success");
    } catch {
      toast(tc("errorGeneric"), "danger");
    }
  };
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <Modal open={open} onClose={onClose} title={t("shareTitle")} sub={isDraft ? undefined : t("shareSub")} closeLabel={tc("close")}>
      {isDraft ? (
        <Notice tone="info">{t("shareDraft")}</Notice>
      ) : (
        <>
          {event.sharingEnabled === false ? <Notice tone="warning">{t("shareSharingOff")}</Notice> : null}
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
            <div className="flex size-[184px] shrink-0 items-center justify-center rounded-panel border border-line-soft bg-white p-3">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt={t("qrAlt", { title: event.title })} width={160} height={160} className="size-40" />
              ) : (
                <span aria-hidden className="size-40 animate-pulse rounded-tile bg-surface-2" />
              )}
            </div>
            <div className="flex w-full min-w-0 flex-col gap-3">
              <span className="text-[13px] font-extrabold text-ink">{t("shareLink")}</span>
              <div className="flex min-w-0 items-center gap-2 rounded-input bg-bg py-1.5 pl-3.5 pr-1.5">
                <span className="min-w-0 flex-1 truncate text-sm text-ink-2">{url}</span>
                <Button size="sm" variant="dark" icon={<Copy size={14} aria-hidden />} onClick={copy}>
                  {t("copy")}
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-success-soft px-3.5 text-[13px] font-extrabold text-success no-underline hover:text-success"
                  href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={14} aria-hidden />
                  {t("shareWhatsApp")}
                </a>
                <a
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-soft px-3.5 text-[13px] font-extrabold text-brand-ink no-underline hover:text-brand-ink"
                  href={`mailto:?subject=${encodeURIComponent(event.title)}&body=${encodeURIComponent(`${text}\n${url}`)}`}
                >
                  <Mail size={14} aria-hidden />
                  {t("shareEmail")}
                </a>
                {canNativeShare ? (
                  <Button size="sm" variant="secondary" icon={<Share2 size={14} aria-hidden />} onClick={() => void navigator.share({ title: event.title, text, url }).catch(() => undefined)}>
                    {t("shareMore")}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </>
      )}
      {!isDraft && qr ? (
        <a
          href={qr}
          download={`${(event.slug ?? "event").replace(/[^\w-]/g, "")}-qr.png`}
          className="inline-flex h-11 items-center justify-center gap-2 self-start whitespace-nowrap rounded-full border-[1.5px] border-line bg-surface px-[18px] text-sm font-extrabold text-ink no-underline hover:border-line-strong hover:text-ink"
        >
          <Download size={16} aria-hidden />
          {t("downloadQr")}
        </a>
      ) : null}
    </Modal>
  );
}
