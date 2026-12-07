"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";

/** "Share" on a venue / organizer page: the public link, copy or native share. */
export function ShareButton({ path, title, tone = "dark" }: { path: string; title: string; tone?: "dark" | "light" }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? path : new URL(path, window.location.origin).toString();

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast(c("linkCopied"), "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(c("errorGeneric"), "danger");
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        className={tone === "dark" ? "border-[1.5px] border-white/35 text-white hover:bg-white/10 hover:text-white" : "border-[1.5px] border-line-strong bg-surface text-ink"}
        onClick={() => setOpen(true)}
      >
        {c("share")}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("shareTitle", { name: title })} sub={t("shareSub")} closeLabel={c("close")} size="sm">
        <div className="flex min-w-0 items-center gap-2 rounded-input border-[1.5px] border-line bg-bg px-3.5 py-3">
          <span className="min-w-0 flex-1 truncate text-sm text-ink">{url}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={copied ? <Check size={16} /> : <Copy size={16} />} onClick={() => void copy()}>
            {c("copyLink")}
          </Button>
          {typeof navigator !== "undefined" && "share" in navigator ? (
            <Button variant="secondary" onClick={() => void navigator.share({ title, url }).catch(() => undefined)}>
              {c("share")}
            </Button>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
