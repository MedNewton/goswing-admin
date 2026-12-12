import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";
import { Card } from "@/ui";
import { CONTACT } from "@/features/site/config";
import { SalesForm } from "@/features/site/sales/SalesForm";
import { PARTNER_TYPES, type PartnerType } from "@/features/site/sales/schema";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("sales");
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: { canonical: "/talk-to-sales" } };
}

/** Talk to sales (form → route 225). `?type=venue|organizer|other` preselects the partner type. */
export default async function TalkToSalesPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const [t, sp] = await Promise.all([getT("sales"), searchParams]);
  const raw = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const initialType: PartnerType = (PARTNER_TYPES as readonly string[]).includes(raw ?? "") ? (raw as PartnerType) : "venue";

  const steps = [
    [t("next1"), t("next1Text")],
    [t("next2"), t("next2Text")],
    [t("next3"), t("next3Text")],
    [t("next4"), t("next4Text")],
  ];

  return (
    <div className="mx-auto grid max-w-[1280px] gap-8 px-4 pb-20 pt-8 sm:px-8 sm:pt-12 lg:grid-cols-[1fr_minmax(0,640px)] lg:gap-12">
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-4">
          <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{t("eyebrow")}</span>
          <h1 className="m-0 text-[36px] font-extrabold leading-[1.04] tracking-[-0.04em] text-balance sm:text-[48px]">{t("title")}</h1>
          <p className="m-0 text-base leading-[1.7] text-muted sm:text-lg">{t("lead")}</p>
        </div>
        <Card className="gap-4">
          <h2 className="m-0 text-xl font-extrabold">{t("nextTitle")}</h2>
          <ol className="m-0 flex list-none flex-col gap-4 p-0">
            {steps.map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-extrabold text-white">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="m-0 font-extrabold">{title}</p>
                  <p className="m-0 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
        <div className="flex flex-col gap-1 text-sm">
          <p className="m-0 font-extrabold">{t("asideTitle")}</p>
          <p className="m-0 text-muted">
            {t("asideText")}{" "}
            <a href={`mailto:${CONTACT.sales}`} className="font-bold">{CONTACT.sales}</a>
          </p>
          <p className="m-0 mt-2 text-muted">
            {t("alreadyPartner")} <Link href="/login" className="font-bold">{t("logIn")}</Link>
          </p>
        </div>
      </div>
      <div className="min-w-0">
        <SalesForm key={initialType} initialType={initialType} />
      </div>
    </div>
  );
}
