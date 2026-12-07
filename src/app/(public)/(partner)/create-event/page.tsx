import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";
import { ButtonLink, Card } from "@/ui";
import { Icon, type IconName } from "@/site/icons";
import { isSignedIn } from "@/site/Header";
import { CreateEventDemo } from "@/features/site/partners/CreateEventDemo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("partners");
  return { title: t("ce_metaTitle"), description: t("ce_metaDescription"), alternates: { canonical: "/create-event" } };
}

/** Create an event (design create-event-marketing). The builder itself lives in the workspace. */
export default async function CreateEventPage() {
  const [t, signedIn] = await Promise.all([getT("partners"), isSignedIn()]);

  const reach: { icon: IconName; title: string; text: string }[] = [
    { icon: "pin", title: t("ce_r1"), text: t("ce_r1_text") },
    { icon: "compass", title: t("ce_r2"), text: t("ce_r2_text") },
    { icon: "bell", title: t("ce_r3"), text: t("ce_r3_text") },
    { icon: "link", title: t("ce_r4"), text: t("ce_r4_text") },
  ];
  const rules = [
    { title: t("ce_rule1"), text: t("ce_rule1_text") },
    { title: t("ce_rule2"), text: t("ce_rule2_text") },
    { title: t("ce_rule3"), text: t("ce_rule3_text") },
    { title: t("ce_rule4"), text: t("ce_rule4_text") },
  ];

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-14 px-4 pb-20 pt-8 sm:px-8 sm:pt-12 lg:gap-20">
      <section className="flex max-w-[860px] flex-col gap-5">
        <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{t("ce_eyebrow")}</span>
        <h1 className="m-0 text-[38px] font-extrabold leading-[1.02] tracking-[-0.04em] text-balance sm:text-[52px] lg:text-[60px]">{t("ce_title")}</h1>
        <p className="m-0 text-base leading-[1.7] text-muted sm:text-lg">{t("ce_sub")}</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={signedIn ? "/workspace" : "/signup"} size="lg">{t("ce_start")}</ButtonLink>
          <ButtonLink href="/talk-to-sales" size="lg" variant="secondary">{t("talkToSales")}</ButtonLink>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {[
          { icon: "home" as const, title: t("ce_venueTitle"), text: t("ce_venueText"), href: "/for-venues", link: t("ce_venueLink") },
          { icon: "team" as const, title: t("ce_orgTitle"), text: t("ce_orgText"), href: "/for-organizers", link: t("ce_orgLink") },
        ].map((c) => (
          <Card key={c.href} className="gap-2.5">
            <span className="flex size-11 items-center justify-center rounded-tile bg-brand-soft text-brand-ink">
              <Icon name={c.icon} size={22} />
            </span>
            <h2 className="m-0 text-xl font-extrabold">{c.title}</h2>
            <p className="m-0 flex-1 leading-relaxed text-muted">{c.text}</p>
            <Link href={c.href} className="font-extrabold">{c.link}</Link>
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{t("ce_howEyebrow")}</span>
          <h2 className="m-0 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[38px]">{t("ce_howTitle")}</h2>
        </div>
        <CreateEventDemo />
      </section>

      <section className="flex flex-col gap-6">
        <h2 className="m-0 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[38px]">{t("ce_reachTitle")}</h2>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {reach.map((r) => (
            <li key={r.title}>
              <Card className="h-full gap-2">
                <Icon name={r.icon} size={22} className="text-brand" />
                <h3 className="m-0 text-lg font-extrabold">{r.title}</h3>
                <p className="m-0 leading-relaxed text-muted">{r.text}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-6">
        <h2 className="m-0 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[38px]">{t("ce_rulesTitle")}</h2>
        <dl className="m-0 grid gap-4 sm:grid-cols-2">
          {rules.map((r) => (
            <div key={r.title} className="min-w-0 rounded-panel bg-surface p-5">
              <dt className="font-extrabold">{r.title}</dt>
              <dd className="m-0 mt-1.5 leading-relaxed text-muted">{r.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-card bg-night p-6 text-white sm:p-10">
        <h2 className="m-0 text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[38px]">{t("ce_ctaTitle")}</h2>
        <p className="m-0 max-w-[640px] leading-relaxed text-white/75">{t("ce_ctaText")}</p>
        <div className="flex flex-wrap gap-3">
          {signedIn ? (
            <ButtonLink href="/workspace" size="lg" variant="light">{t("openWorkspace")}</ButtonLink>
          ) : (
            <>
              <ButtonLink href="/signup" size="lg">{t("becomePartner")}</ButtonLink>
              <ButtonLink href="/login" size="lg" variant="light">{t("logInWorkspace")}</ButtonLink>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
