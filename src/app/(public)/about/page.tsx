import type { Metadata } from "next";
import Link from "next/link";
import { getCitiesWithCounts } from "@/lib/data/discover";
import { attempt } from "@/lib/api/client";
import { getT } from "@/i18n/server";
import { ButtonLink, Card } from "@/ui";
import { NightArt } from "@/features/site/NightArt";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("about");
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: { canonical: "/about" } };
}

/** About (design web-about). Cities come from route 126 (`/v1/public/cities`). */
export default async function AboutPage() {
  const t = await getT("about");
  const cities = await attempt(() => getCitiesWithCounts());
  const cityNames = cities.status === "ok" ? cities.data.filter((c) => c.eventCount + c.venueCount > 0).map((c) => c.city) : [];

  const pillars = [
    { title: t("guestsTitle"), text: t("guestsText") },
    { title: t("partnersTitle"), text: t("partnersText") },
    { title: t("crowdTitle"), text: t("crowdText") },
  ];

  return (
    <section className="mx-auto flex max-w-[1280px] flex-col gap-7 px-4 pb-20 pt-8 sm:px-8 sm:pt-12">
      <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-[18px]">
          <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{t("eyebrow")}</span>
          <h1 className="m-0 text-[40px] font-extrabold leading-none tracking-[-0.04em] text-balance sm:text-[52px] lg:text-[60px]">
            {t("titleA")} <span className="text-live">{t("titleEm")}</span> {t("titleB")}
          </h1>
          <p className="m-0 text-base leading-[1.7] text-muted sm:text-lg">{t("lead")}</p>
        </div>
        <NightArt className="h-[240px] sm:h-[320px] lg:h-[380px]" label={t("artAlt")} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {pillars.map((p) => (
          <Card key={p.title} className="gap-2 shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
            <h2 className="m-0 text-xl font-extrabold">{p.title}</h2>
            <p className="m-0 leading-relaxed text-muted">{p.text}</p>
          </Card>
        ))}
      </div>

      <Card padding="lg" className="gap-4 shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
        <h2 className="m-0 text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[32px]">{t("liveIn")}</h2>
        {cityNames.length > 0 ? (
          <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0">
            {cityNames.map((city) => (
              <li key={city}>
                <Link
                  href={`/events?city=${encodeURIComponent(city)}`}
                  className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-bg px-[18px] text-base font-extrabold text-ink no-underline hover:bg-brand-soft hover:text-ink"
                >
                  <span aria-hidden>⌖</span>
                  {city}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-muted">{t("citiesEmpty")}</p>
        )}
      </Card>

      <Card padding="lg" className="gap-2 shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
        <h2 className="m-0 text-2xl font-extrabold">{t("storyTitle")}</h2>
        <p className="m-0 leading-[1.7] text-ink-2">{t("storyText")}</p>
        <p className="m-0 text-sm text-muted">{t("operatedBy")}</p>
      </Card>

      <Card className="flex-row flex-wrap items-center justify-between gap-4 shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="m-0 text-xl font-extrabold">{t("ctaTitle")}</h2>
          <p className="m-0 text-muted">{t("ctaText")}</p>
        </div>
        <ButtonLink href="/for-venues">{t("cta")}</ButtonLink>
      </Card>
    </section>
  );
}
