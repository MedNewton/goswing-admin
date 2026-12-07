import { cookies } from "next/headers";
import { getT } from "@/i18n/server";
import { CONSENT_COOKIE, parseConsent } from "@/site/consent";
import { CookieBanner } from "@/site/CookieBanner";
import { SiteFooter } from "@/site/Footer";
import { SiteHeader } from "@/site/Header";
import { HeaderGate } from "@/site/HeaderGate";

/**
 * Public site + partner marketing pages. The default header is hidden on the
 * pages of the `(partner)` group, whose own layout renders the partner header.
 */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const t = await getT("site");
  const consent = parseConsent((await cookies()).get(CONSENT_COOKIE)?.value);
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-ink px-4 py-2 text-sm font-extrabold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:text-white"
      >
        {t("skipToContent")}
      </a>
      <HeaderGate>
        <SiteHeader />
      </HeaderGate>
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <CookieBanner initial={consent} />
    </div>
  );
}
