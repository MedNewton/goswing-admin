"use client";

import { setLocale, useLocale, useT } from "@/i18n/client";
import type { Locale } from "@/i18n/define";
import { cn } from "@/ui";
import { OPEN_COOKIE_SETTINGS_EVENT } from "./consent";

/** FR / EN pill switch. `tone="dark"` for the footer. */
export function LangSwitch({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const t = useT("site");
  const locale = useLocale();
  const pill = (l: Locale) => {
    const on = l === locale;
    return cn(
      "h-[34px] min-w-10 rounded-full border-none px-2.5 text-[13px] font-extrabold transition-colors",
      tone === "light" ? (on ? "bg-ink text-white" : "bg-transparent text-muted hover:text-ink") : on ? "bg-white text-ink" : "bg-transparent text-[#C9C6D9] hover:text-white",
    );
  };
  return (
    <div role="group" aria-label={t("language")} className={cn("flex shrink-0 rounded-full p-[3px]", tone === "light" ? "bg-surface-2" : "bg-ink-2", className)}>
      {(["fr", "en"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={l === locale} onClick={() => l !== locale && setLocale(l)} className={pill(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** Footer "Cookie settings": re-opens the consent choices. */
export function CookieSettingsLink({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <a
      href="#cookie-settings"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
      }}
    >
      {children}
    </a>
  );
}
