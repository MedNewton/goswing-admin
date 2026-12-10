"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, Modal, Toggle } from "@/ui";
import { CONSENT_POLICY_VERSION, OPEN_COOKIE_SETTINGS_EVENT, readConsentCookie, writeConsentCookie, type Consent } from "./consent";
import { logConsent } from "./consentActions";

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // Route 228 wants a UUID: build a v4 one by hand on old browsers.
  const h = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  h[12] = "4";
  h[16] = "89ab"[Math.floor(Math.random() * 4)] ?? "8";
  const s = h.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

/**
 * Cookie consent banner (design cookie-banner.html): Refuse all / Accept all /
 * Choose. "Choose" and the footer "Cookie settings" link open the choices
 * dialog. The choice lives in the `gs_consent` cookie for 6 months; the server
 * passes the current value so the banner renders without a flash.
 */
export function CookieBanner({ initial }: { initial?: Consent | null }) {
  const t = useT("site");
  const locale = useLocale();
  const [consent, setConsent] = useState<Consent | null>(initial ?? null);
  const [bannerOpen, setBannerOpen] = useState(!initial);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [draft, setDraft] = useState({ analytics: initial?.analytics ?? false, marketing: initial?.marketing ?? false });

  // The cookie may have changed in another tab since the server rendered.
  useEffect(() => {
    const current = readConsentCookie();
    if (current) {
      setConsent(current);
      setBannerOpen(false);
    }
  }, []);

  const openPrefs = useCallback(() => {
    const current = readConsentCookie();
    setDraft({ analytics: current?.analytics ?? false, marketing: current?.marketing ?? false });
    setPrefsOpen(true);
  }, []);

  useEffect(() => {
    const onOpen = () => openPrefs();
    // Any link to "#cookie-settings" (e.g. in help answers) opens the choices too.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href="#cookie-settings"]') : null;
      if (!a) return;
      e.preventDefault();
      openPrefs();
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
      document.removeEventListener("click", onClick, true);
    };
  }, [openPrefs]);

  function save(choice: { analytics: boolean; marketing: boolean }, action: "accept_all" | "refuse_all" | "custom") {
    const next: Consent = {
      necessary: true,
      analytics: choice.analytics,
      marketing: choice.marketing,
      at: new Date().toISOString(),
      id: consent?.id && consent.id !== "unknown" ? consent.id : newId(),
      v: CONSENT_POLICY_VERSION,
    };
    writeConsentCookie(next);
    setConsent(next);
    setBannerOpen(false);
    setPrefsOpen(false);
    void logConsent({ consentId: next.id, action, analytics: next.analytics, marketing: next.marketing, locale }).catch(() => undefined);
  }

  const cats = [
    { key: "necessary" as const, name: t("catNecessary"), desc: t("catNecessaryDesc") },
    { key: "analytics" as const, name: t("catAnalytics"), desc: t("catAnalyticsDesc") },
    { key: "marketing" as const, name: t("catMarketing"), desc: t("catMarketingDesc") },
  ];

  return (
    <>
      {bannerOpen && !prefsOpen ? (
        <div
          role="region"
          aria-label={t("cookieTitle")}
          className="fixed inset-x-3 bottom-3 z-[900] flex flex-col gap-3.5 rounded-card bg-surface p-5 shadow-[0_16px_48px_rgba(20,18,31,0.22)] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[min(520px,calc(100vw-40px))] sm:p-6"
        >
          <b className="text-lg font-extrabold text-ink">{t("cookieTitle")}</b>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-[15px]">
            {t("cookieText")}{" "}
            <Link href="/legal/cookies" className="font-bold text-brand-ink">
              {t("cookiePolicy")}
            </Link>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => save({ analytics: false, marketing: false }, "refuse_all")}
              className="h-12 min-w-0 flex-[1_1_140px] rounded-full border-[1.5px] border-ink bg-surface px-5 text-[15px] font-extrabold text-ink hover:bg-bg"
            >
              {t("refuseAll")}
            </button>
            <button
              type="button"
              onClick={() => save({ analytics: true, marketing: true }, "accept_all")}
              className="h-12 min-w-0 flex-[1_1_140px] rounded-full border-[1.5px] border-ink bg-ink px-5 text-[15px] font-extrabold text-white hover:bg-ink-2"
            >
              {t("acceptAll")}
            </button>
          </div>
          <button type="button" onClick={openPrefs} className="h-11 self-start border-none bg-transparent px-1 text-[15px] font-extrabold text-brand-ink underline">
            {t("customize")}
          </button>
        </div>
      ) : null}

      <Modal
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        title={t("cookieChoices")}
        sub={t("cookieModalSub")}
        size="sm"
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => save({ analytics: false, marketing: false }, "refuse_all")}>
              {t("refuseAll")}
            </Button>
            <Button onClick={() => save(draft, "custom")}>{t("saveChoices")}</Button>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          {cats.map((c) => (
            <div key={c.key} className="rounded-[18px] bg-bg px-3.5 py-3">
              <Toggle
                label={c.name}
                description={c.desc}
                checked={c.key === "necessary" ? true : draft[c.key]}
                disabled={c.key === "necessary"}
                onChange={(v) => {
                  if (c.key !== "necessary") setDraft((d) => ({ ...d, [c.key]: v }));
                }}
              />
            </div>
          ))}
        </div>
        <Link href="/legal/cookies" className="text-sm font-bold text-brand-ink" onClick={() => setPrefsOpen(false)}>
          {t("cookiePolicy")}
        </Link>
      </Modal>
    </>
  );
}
