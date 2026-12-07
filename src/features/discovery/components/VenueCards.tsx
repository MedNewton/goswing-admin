import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/ui";
import { venueDeepLink } from "../config";
import { openStatus, ratingText, relativeDay, venueHref, venueLine, type ExploreT } from "../format";
import type { VenueCard as Venue } from "../types";
import { AppActionButton } from "./AppHandoff";
import { Photo } from "./Photo";

async function ctx() {
  const [locale, t] = await Promise.all([getLocale(), getT("explore")]);
  return { locale, t: t as unknown as ExploreT };
}

const badge = "inline-flex h-[30px] items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-extrabold";

/** Photo card (home "Places worth knowing", "Best places this week"). */
export async function VenueCard({ venue: v, rank, showNext = false }: { venue: Venue; rank?: number; showNext?: boolean }) {
  const { locale, t } = await ctx();
  const status = openStatus(v, locale, t);
  const line = venueLine(v, locale, t);
  return (
    <Link href={venueHref(v) ?? "/venues"} className="group flex min-w-0 flex-col overflow-hidden rounded-[24px] bg-surface text-ink no-underline shadow-[0_4px_16px_rgba(20,18,31,0.05)] hover:text-ink hover:shadow-[var(--shadow-pop)]">
      <Photo src={v.coverImageUrl} alt="" seed={v.id} className="h-[180px] sm:h-[200px]" imgClassName="transition-transform duration-300 group-hover:scale-[1.03]">
        <span className="absolute inset-x-3.5 top-3.5 flex justify-between gap-2">
          {v.rating ? (
            <span className={cn(badge, "bg-white text-ink")} aria-label={t("rating", { rating: ratingText(v.rating.average, locale) })}>
              <span aria-hidden className="text-[#C98A00]">★</span>
              {ratingText(v.rating.average, locale)}
            </span>
          ) : (
            <span />
          )}
          {rank ? <span className={cn(badge, "bg-brand text-white")}>{t("rank", { rank })}</span> : null}
        </span>
      </Photo>
      <span className="flex min-w-0 flex-col gap-1 px-[18px] pb-5 pt-4">
        <span className="truncate text-lg font-extrabold">{v.name}</span>
        {line ? <span className="truncate text-sm text-muted">{line}</span> : null}
        {status ? <span className={cn("truncate text-[13px] font-bold", status.open ? "text-success" : "text-warning")}>{status.label}</span> : null}
        {showNext && v.nextEvent ? (
          <span className="mt-2 truncate text-[13px] font-bold text-brand-ink">{t("next", { when: relativeDay(v.nextEvent.startsAt, locale, t), title: v.nextEvent.title })}</span>
        ) : null}
      </span>
    </Link>
  );
}

/** List row with Follow (explore venues "All venues"). */
export async function VenueRow({ venue: v }: { venue: Venue }) {
  const { locale, t } = await ctx();
  const status = openStatus(v, locale, t);
  const line = venueLine(v, locale, t, true);
  const stats = [
    v.rating ? t("reviews", { count: v.rating.count }) : null,
    v.eventsThisWeek !== null ? t("eventsThisWeek", { count: v.eventsThisWeek }) : v.eventsThisMonth ? t("eventsThisMonth", { count: v.eventsThisMonth }) : null,
  ].filter(Boolean);
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[26px] bg-surface p-3 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:gap-4 sm:p-3.5">
      <Link href={venueHref(v) ?? "/venues"} className="flex min-w-0 flex-1 items-center gap-3 text-ink no-underline hover:text-ink sm:gap-4">
        <Photo src={v.coverImageUrl} alt="" seed={v.id} className="size-20 shrink-0 rounded-[18px] sm:size-[104px] sm:rounded-[20px]" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {status ? <span className={cn("truncate text-[13px] font-bold", status.open ? "text-success" : "text-warning")}>{status.label}</span> : null}
          <span className="truncate text-[17px] font-extrabold sm:text-lg">{v.name}</span>
          {line ? <span className="truncate text-sm text-muted">{line}</span> : null}
          {v.rating || stats.length ? (
            <span className="truncate text-sm font-bold">
              {v.rating ? (
                <>
                  <span aria-hidden className="text-[#C98A00]">★</span> {ratingText(v.rating.average, locale)}{" "}
                </>
              ) : null}
              {stats.length ? <span className="font-medium text-muted">{v.rating ? "· " : ""}{stats.join(" · ")}</span> : null}
            </span>
          ) : null}
        </span>
      </Link>
      <AppActionButton intent="follow" name={v.name} deepLink={venueDeepLink(v.slug ?? v.id, "follow")} variant="primary" size="sm" ariaLabel={t("followName", { name: v.name })}>
        {t("follow")}
      </AppActionButton>
    </div>
  );
}
