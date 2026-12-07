import Link from "next/link";
import { socialLinks } from "@/features/site/config";
import { getT } from "@/i18n/server";
import { AppleGlyph, LogoMark, PlayGlyph, SocialGlyph } from "./icons";
import { CookieSettingsLink, LangSwitch } from "./LangSwitch";

const linkCls = "text-sm text-[#C9C6D9] no-underline hover:text-white";
const smallCls = "text-[13px] text-[#A9A6BA] no-underline hover:text-white";

/** Public site footer (design footer.html). Links only to pages that exist. */
export async function SiteFooter() {
  const t = await getT("site");
  const socials = socialLinks();
  const socialLabel = { instagram: t("onInstagram"), tiktok: t("onTiktok"), linkedin: t("onLinkedin") };

  const columns: { title: string; links: { href: string; label: string }[] }[] = [
    {
      title: t("colExplore"),
      links: [
        { href: "/events", label: t("events") },
        { href: "/venues", label: t("venues") },
        { href: "/events?when=tonight", label: t("tonight") },
        { href: "/app", label: t("getApp") },
      ],
    },
    {
      title: t("colPartners"),
      links: [
        { href: "/for-venues", label: t("forVenues") },
        { href: "/for-organizers", label: t("forOrganizers") },
        { href: "/create-event", label: t("createEvent") },
        { href: "/talk-to-sales", label: t("talkToSales") },
        { href: "/login", label: t("logInWorkspace") },
      ],
    },
    { title: t("colCompany"), links: [{ href: "/about", label: t("about") }] },
    {
      title: t("colSupport"),
      links: [
        { href: "/help", label: t("helpCenter") },
        { href: "/legal/safety", label: t("safetyCenter") },
        { href: "/legal/community", label: t("communityGuidelines") },
        { href: "/legal/report", label: t("reportContent") },
        { href: "/help#contact", label: t("contactUs") },
      ],
    },
  ];

  const legal = [
    { href: "/legal/legal-notice", label: t("legalNotice") },
    { href: "/legal/terms", label: t("termsOfUse") },
    { href: "/legal/terms-of-sale", label: t("termsOfSale") },
    { href: "/legal/refunds", label: t("refunds") },
    { href: "/legal/privacy", label: t("privacy") },
    { href: "/legal/cookies", label: t("cookies") },
  ];

  return (
    <footer aria-label={t("footerAria")} className="bg-ink text-white print:hidden">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-12 px-4 pb-8 pt-14 sm:px-8 sm:pt-16">
        <div className="flex flex-wrap gap-12">
          <div className="flex max-w-[380px] flex-[1_1_300px] flex-col gap-4">
            <Link href="/" aria-label={t("homeAria")} className="flex items-center gap-2.5 text-white no-underline hover:text-white">
              <LogoMark />
              <span className="text-[22px] font-extrabold tracking-[-0.03em]">GooSwing</span>
            </Link>
            <p className="m-0 text-[15px] leading-relaxed text-[#C9C6D9]">{t("footerTagline")}</p>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/app" className="flex h-11 items-center gap-2 whitespace-nowrap rounded-field border-[1.5px] border-[#3A3650] px-4 text-[13px] font-bold text-white no-underline hover:border-white hover:text-white">
                <AppleGlyph size={18} />
                {t("appStore")}
              </Link>
              <Link href="/app" className="flex h-11 items-center gap-2 whitespace-nowrap rounded-field border-[1.5px] border-[#3A3650] px-4 text-[13px] font-bold text-white no-underline hover:border-white hover:text-white">
                <PlayGlyph size={15} />
                {t("googlePlay")}
              </Link>
            </div>
          </div>
          <div className="grid min-w-0 flex-[2_1_560px] grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
            {columns.map((col) => (
              <nav key={col.title} aria-label={col.title} className="flex min-w-0 flex-col gap-3">
                <span className="text-sm font-extrabold">{col.title}</span>
                {col.links.map((l) => (
                  <Link key={l.href} href={l.href} className={linkCls}>
                    {l.label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ink-2 pt-6">
          <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-2 text-[13px] leading-relaxed text-[#A9A6BA]">
            <span>{t("copyright", { year: new Date().getFullYear() })}</span>
            <nav aria-label={t("legalLinks")} className="flex flex-wrap gap-x-3.5 gap-y-1">
              {legal.map((l) => (
                <Link key={l.href} href={l.href} className={smallCls}>
                  {l.label}
                </Link>
              ))}
              <CookieSettingsLink className={smallCls}>{t("cookieSettings")}</CookieSettingsLink>
              <Link href="/legal/delete-account" className={smallCls}>
                {t("deleteAccount")}
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <LangSwitch tone="dark" className="mr-1.5" />
            {socials.map((s) => (
              <a
                key={s.kind}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                aria-label={socialLabel[s.kind]}
                className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-[#3A3650] text-white hover:border-white hover:text-white"
              >
                <SocialGlyph kind={s.kind} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
