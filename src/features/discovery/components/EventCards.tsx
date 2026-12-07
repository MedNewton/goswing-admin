import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/ui";
import { categoryLabel, eventHref, isLive, priceLabel, whenLabel, whereLabel, type ExploreT } from "../format";
import type { EventCard as Ev } from "../types";
import { Photo } from "./Photo";

const pill = "inline-flex h-[30px] max-w-[calc(100%-24px)] items-center truncate whitespace-nowrap rounded-full px-3 text-[13px] font-extrabold";

async function ctx() {
  const [locale, t] = await Promise.all([getLocale(), getT("explore")]);
  return { locale, t: t as unknown as ExploreT };
}

/** Grid card (explore, home row, similar, venue / organizer events). */
export async function EventCard({ event: e, subtitle, compact = false, className }: { event: Ev; subtitle?: string | null; compact?: boolean; className?: string }) {
  const { locale, t } = await ctx();
  const price = priceLabel(e, locale, t);
  const tag = categoryLabel(e);
  const live = isLive(e);
  const songs = e.musicMode === "suggest" || e.musicMode === "both";
  return (
    <Link
      href={eventHref(e)}
      className={cn("group flex min-w-0 flex-col overflow-hidden rounded-[24px] bg-surface text-ink no-underline shadow-[0_4px_16px_rgba(20,18,31,0.05)] transition-shadow hover:text-ink hover:shadow-[var(--shadow-pop)]", className)}
    >
      <Photo src={e.imageUrl} alt="" seed={e.id} className={compact ? "h-[160px]" : "h-[190px]"} imgClassName="transition-transform duration-300 group-hover:scale-[1.03]">
        <span className="absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2">
          <span className={cn(pill, "bg-white text-ink")}>{whenLabel(e.startsAt, locale, t)}</span>
          {e.status === "cancelled" ? (
            <span className={cn(pill, "shrink-0 bg-ink text-white")}>{t("cancelled")}</span>
          ) : live ? (
            <span className={cn(pill, "shrink-0 bg-live text-[12px] text-white")}>{t("liveNow")}</span>
          ) : null}
        </span>
      </Photo>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-[18px] pb-5">
        <span className="line-clamp-2 text-lg font-extrabold leading-snug tracking-[-0.01em]">{e.title}</span>
        {subtitle !== null ? <span className="truncate text-sm text-muted">{subtitle ?? whereLabel(e, t)}</span> : null}
        {!compact && (tag || songs) ? (
          <span className="mt-1 flex flex-wrap gap-1.5">
            {tag ? <span className="max-w-full truncate rounded-full bg-brand-soft px-2.5 py-1 text-xs font-extrabold text-brand-ink">{tag}</span> : null}
            {songs ? <span className="whitespace-nowrap rounded-full bg-live-soft px-2.5 py-1 text-xs font-extrabold text-live-ink">{t("songRequests")}</span> : null}
          </span>
        ) : null}
        <span className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span className="truncate text-[15px] font-extrabold">{price ?? ""}</span>
          {compact ? (
            tag ? <span className="truncate text-[13px] font-bold text-brand-ink">{tag}</span> : null
          ) : e.attendeeCount ? (
            <span className="shrink-0 text-[13px] text-muted">{t("going", { count: e.attendeeCount })}</span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}

/** Big "Featured this week" card. */
export async function FeaturedEventCard({ event: e }: { event: Ev }) {
  const { locale, t } = await ctx();
  const price = priceLabel(e, locale, t);
  return (
    <Link href={eventHref(e)} className="group relative flex min-h-[300px] min-w-0 items-end overflow-hidden rounded-[32px] text-white no-underline hover:text-white sm:min-h-[360px]">
      <span className="absolute inset-0">
        <Photo src={e.imageUrl} alt="" seed={e.id} className="size-full" imgClassName="transition-transform duration-300 group-hover:scale-[1.03]" />
      </span>
      <span className={cn(pill, "absolute left-5 top-5 bg-white text-ink")}>{whenLabel(e.startsAt, locale, t)}</span>
      <span className="relative flex w-full flex-wrap items-end justify-between gap-4 bg-[rgba(14,11,22,0.72)] p-6 sm:p-7">
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="line-clamp-2 text-2xl font-extrabold tracking-[-0.02em] sm:text-[30px] sm:leading-tight">{e.title}</span>
          <span className="truncate text-[15px] text-[#E4E1EE]">{whereLabel(e, t)}</span>
        </span>
        {price ? <span className="inline-flex h-12 shrink-0 items-center whitespace-nowrap rounded-full bg-white px-[22px] text-[15px] font-extrabold text-brand-ink">{price}</span> : null}
      </span>
    </Link>
  );
}

/** Compact row (map view side list). */
export async function EventRow({ event: e }: { event: Ev }) {
  const { locale, t } = await ctx();
  const price = priceLabel(e, locale, t);
  return (
    <Link href={eventHref(e)} className="flex min-w-0 gap-3.5 rounded-[22px] bg-surface p-3 text-ink no-underline hover:text-ink hover:shadow-[var(--shadow-pop)]">
      <Photo src={e.imageUrl} alt="" seed={e.id} className="size-24 shrink-0 rounded-tile" />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-xs font-extrabold text-live-ink">{isLive(e) ? t("liveNow") : whenLabel(e.startsAt, locale, t)}</span>
        <span className="line-clamp-2 text-base font-extrabold leading-snug">{e.title}</span>
        <span className="truncate text-[13px] text-muted">{whereLabel(e, t)}</span>
        {price ? <span className="text-sm font-extrabold">{price}</span> : null}
      </span>
    </Link>
  );
}
