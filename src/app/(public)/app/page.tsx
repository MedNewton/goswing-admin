import type { Metadata } from "next";
import { toString as renderQr } from "qrcode";
import { storeLinks } from "@/features/site/config";
import { PhoneShowcase } from "@/features/site/getapp/PhoneShowcase";
import { SmsLinkForm } from "@/features/site/getapp/SmsLinkForm";
import { StoreBadges } from "@/features/site/StoreBadges";
import { getLocale, getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("getApp");
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: { canonical: "/app" } };
}

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.gooswing.com").replace(/\/$/, "");

/** QR to this page: on a phone it shows the store badges. */
async function qrDataUrl(): Promise<string | null> {
  try {
    const svg = await renderQr(`${SITE_URL}/app`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#14121F", light: "#FFFFFF" } });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch {
    return null;
  }
}

/** Get the app (design web-get-app). SMS link = route 224. */
export default async function GetAppPage() {
  const [t, locale, qr] = await Promise.all([getT("getApp"), getLocale(), qrDataUrl()]);
  const labels = { downloadOn: t("downloadOn"), getItOn: t("getItOn"), appStore: t("appStore"), googlePlay: t("googlePlay"), soon: t("storeSoon") };

  return (
    <section className="mx-auto flex max-w-[1280px] flex-col gap-8 px-4 pb-20 pt-6 sm:px-8 sm:pt-8">
      <div className="grid items-center gap-10 rounded-card bg-ink p-7 text-white sm:p-10 lg:grid-cols-2 lg:p-14">
        <div className="flex min-w-0 flex-col gap-5">
          <span className="inline-flex h-[30px] items-center self-start whitespace-nowrap rounded-full bg-ink-2 px-3 text-[13px] font-extrabold text-[#F4B3CC]">{t("eyebrow")}</span>
          <h1 className="m-0 text-[42px] font-extrabold leading-none tracking-[-0.04em] sm:text-[54px] lg:text-[64px]">
            {t("titleA")}
            <br />
            <span className="text-[#FF6FA3]">{t("titleB")}</span>
          </h1>
          <p className="m-0 text-base leading-relaxed text-[#CFCBDD] sm:text-lg">{t("lead")}</p>
          <StoreBadges links={storeLinks()} labels={labels} />
        </div>
        {qr ? (
          <div className="hidden flex-col items-center gap-3 justify-self-center rounded-card bg-white p-7 text-center text-ink sm:flex lg:justify-self-end">
            {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
            <img src={qr} alt={t("qrAlt")} width={180} height={180} className="size-[180px]" />
            <b className="max-w-[220px] text-sm">{t("scanTitle")}</b>
            <span className="text-[13px] text-muted">{t("scanSub")}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-col gap-1.5 text-center">
        <h2 className="m-0 text-[28px] font-extrabold tracking-[-0.03em] text-balance sm:text-4xl">{t("showcaseTitle")}</h2>
        <span className="text-base text-muted sm:text-[17px]">{t("showcaseSub")}</span>
      </div>
      <PhoneShowcase t={t} locale={locale} />

      <SmsLinkForm />
    </section>
  );
}
