"use client";

import { Mail, MessageCircle, MessageSquare, Share2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { Button, Modal, cn } from "@/ui";

/** Share dialog (design web-event "Share this night"): WhatsApp, Messages, Email, system share, copy link. */
export function ShareButton({ url, title, dialogTitle, variant = "pill", className }: { url: string; title: string; dialogTitle: string; variant?: "pill" | "icon"; className?: string }) {
  const t = useT("explore");
  const tc = useT("common");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  const text = t("shareText", { title });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  const tile = "flex h-[72px] min-w-0 flex-col items-center justify-center gap-1 rounded-tile border-[1.5px] border-line bg-surface px-2 text-[13px] font-extrabold text-ink no-underline hover:border-line-strong hover:text-ink";
  const options: { key: string; label: string; icon: ReactNode; href?: string; onClick?: () => void }[] = [
    { key: "wa", label: t("whatsapp"), icon: <MessageCircle size={20} aria-hidden />, href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { key: "sms", label: t("messages"), icon: <MessageSquare size={20} aria-hidden />, href: `sms:?&body=${encodeURIComponent(`${text} ${url}`)}` },
    { key: "mail", label: t("email"), icon: <Mail size={20} aria-hidden />, href: `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}` },
  ];
  if (canShare) {
    options.push({ key: "more", label: t("moreOptions"), icon: <Share2 size={20} aria-hidden />, onClick: () => void navigator.share({ title: text, url }).catch(() => undefined) });
  }

  return (
    <>
      {variant === "icon" ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={dialogTitle} aria-haspopup="dialog" className={cn("flex size-11 items-center justify-center rounded-full border-none bg-white text-ink shadow-[0_2px_8px_rgba(20,18,31,0.12)] hover:bg-bg", className)}>
          <Share2 size={18} aria-hidden />
        </button>
      ) : (
        <Button variant="secondary" icon={<Share2 size={16} aria-hidden />} onClick={() => setOpen(true)} aria-haspopup="dialog" className={className}>
          {t("share")}
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={dialogTitle} closeLabel={tc("close")}>
        <div className={cn("grid gap-2.5", options.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3")}>
          {options.map((o) =>
            o.href ? (
              <a key={o.key} href={o.href} target={o.key === "wa" ? "_blank" : undefined} rel="noreferrer" className={tile}>
                {o.icon}
                <span className="max-w-full truncate">{o.label}</span>
              </a>
            ) : (
              <button key={o.key} type="button" onClick={o.onClick} className={tile}>
                {o.icon}
                <span className="max-w-full truncate">{o.label}</span>
              </button>
            ),
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input readOnly value={url} aria-label={t("link")} onFocus={(e) => e.currentTarget.select()} className="h-12 min-w-0 flex-1 rounded-input border-[1.5px] border-line bg-surface px-3.5 text-[15px] text-ink outline-none focus:border-brand" />
          <Button onClick={() => void copy()} aria-live="polite">
            {copied ? t("copied") : t("copyLink")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
