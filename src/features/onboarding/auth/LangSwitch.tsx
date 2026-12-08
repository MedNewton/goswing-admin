"use client";

import { setLocale, useLocale, useT } from "@/i18n/client";
import type { Locale } from "@/i18n/define";
import { Segmented } from "@/ui/Chip";

/** FR / EN switch for the login, sign-up and onboarding headers. */
export function LangSwitch() {
  const locale = useLocale();
  const t = useT("auth");
  return (
    <Segmented<Locale>
      label={t("language")}
      size="sm"
      value={locale}
      onChange={(l) => l !== locale && setLocale(l)}
      options={[
        { value: "fr", label: "FR" },
        { value: "en", label: "EN" },
      ]}
    />
  );
}
