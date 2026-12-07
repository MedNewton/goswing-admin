"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { LOCALE_COOKIE, format, type KeyOf, type Locale, type Vars } from "./define";
import { registry, type Namespace, type Registry } from "./registry";

const LocaleContext = createContext<Locale>("fr");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Client components: `const t = useT("wsEvents"); t("title")`. */
export function useT<N extends Namespace>(ns: N): (key: KeyOf<Registry[N]>, vars?: Vars) => string {
  const locale = useLocale();
  return useCallback(
    (key: KeyOf<Registry[N]>, vars?: Vars) => {
      const m = registry[ns] as { en: Record<string, string>; fr: Record<string, string> };
      return format(m[locale], m.en, key as string, vars);
    },
    [ns, locale],
  );
}

/** Switch language: stores the cookie and reloads so server pages re-render. */
export function setLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale};path=/;max-age=${60 * 60 * 24 * 365};samesite=lax`;
  window.location.reload();
}
