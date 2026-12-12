"use client";

import { useT } from "@/i18n/client";
import { cn } from "@/ui";
import { APP_STORE_URL, PLAY_STORE_URL } from "../config";

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.2 1-4 2.5-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.5-1-2.5-4.1zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z" />
    </svg>
  );
}

function PlayLogo({ className }: { className?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M4 2.5v19c0 .4.4.6.7.4L14 12 4.7 2.1c-.3-.2-.7 0-.7.4zM15.4 13.4l2.6 2.6-11 6.2 8.4-8.8zM18 8l-2.6 2.6L7 1.8 18 8zM19.2 8.7l2.4 1.4c.8.5.8 1.4 0 1.9l-2.4 1.4-2.8-2.4 2.8-2.3z" />
    </svg>
  );
}

/** App Store + Google Play badges. `tone="light"` for dark backgrounds. */
export function StoreBadges({ tone = "dark", size = "md", className }: { tone?: "dark" | "light"; size?: "md" | "lg"; className?: string }) {
  const t = useT("explore");
  const cls = cn(
    "flex shrink-0 items-center gap-3 rounded-tile px-5 no-underline",
    size === "lg" ? "h-[60px]" : "h-[54px]",
    tone === "dark" ? "bg-ink text-white hover:bg-ink-2 hover:text-white" : "bg-white text-ink hover:bg-bg hover:text-ink",
  );
  const external = (href: string) => (href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {});
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      <a href={APP_STORE_URL} className={cls} {...external(APP_STORE_URL)}>
        <AppleLogo />
        <span className="flex flex-col leading-tight">
          <span className="text-[11px] font-semibold">{t("downloadOn")}</span>
          <span className="text-[17px] font-extrabold">{t("appStore")}</span>
        </span>
      </a>
      <a href={PLAY_STORE_URL} className={cls} {...external(PLAY_STORE_URL)}>
        <PlayLogo />
        <span className="flex flex-col leading-tight">
          <span className="text-[11px] font-semibold">{t("getItOn")}</span>
          <span className="text-[17px] font-extrabold">{t("googlePlay")}</span>
        </span>
      </a>
    </div>
  );
}
