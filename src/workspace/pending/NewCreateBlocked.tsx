import Link from "next/link";
import { BellRing, ShieldCheck, Timer } from "lucide-react";
import type { ReadyWorkspace } from "../guards";
import { getT } from "@/i18n/server";
import { Page } from "@/ui/Page";
import { getPlatformBits } from "@/features/onboarding/platform";
import { PendingHero } from "@/features/onboarding/pending/Hero";

/** "Create event" while unverified (design newCreateBlocked). */
export async function NewCreateBlocked({ ws }: { ws: ReadyWorkspace }) {
  const [t, platform] = await Promise.all([getT("wsPending"), getPlatformBits()]);
  const days = platform.reviewBusinessDays;
  const cards = [
    { icon: <ShieldCheck size={22} />, title: t("whyTitle"), body: t("whyBody") },
    { icon: <Timer size={22} />, title: t("howLongTitle"), body: days ? t("howLongBody", { count: days }) : t("howLongSoon") },
    { icon: <BellRing size={22} />, title: t("whenTitle"), body: t("whenBody") },
  ];
  return (
    <Page>
      <Link href="/workspace/events" className="self-start text-sm font-extrabold text-muted no-underline hover:text-ink">
        {t("backEvents")}
      </Link>
      <PendingHero ws={ws} title={t("blockTitle")} />
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((c) => (
          <div key={c.title} className="flex min-w-0 flex-col gap-2 rounded-card bg-surface p-5 sm:p-6">
            <span aria-hidden className="flex size-11 items-center justify-center rounded-tile bg-brand-soft text-brand-ink">
              {c.icon}
            </span>
            <b className="text-ink">{c.title}</b>
            <span className="text-sm leading-relaxed text-muted">{c.body}</span>
          </div>
        ))}
      </div>
    </Page>
  );
}
