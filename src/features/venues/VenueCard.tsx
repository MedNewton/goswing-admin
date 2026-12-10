/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Locale } from "@/i18n/define";
import { formatDate, formatNumber } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { initialsOf } from "@/workspace/names";
import { cn } from "@/ui/cn";
import { humanizeType, toCategory, type AdminVenue } from "./types";

export async function VenueStatusBadge({ venue, className }: { venue: AdminVenue; className?: string }) {
  const t = await getT("wsVenues");
  let tone = "bg-warning-soft text-warning";
  let label: string | null = null;
  if (!venue.isActive) {
    tone = "bg-surface-2 text-ink-2";
    label = t("statusInactive");
  } else if (venue.verificationStatus === "verified") {
    tone = "bg-success-soft text-success";
    label = t("statusVerified");
  } else if (venue.verificationStatus === "rejected" || venue.verificationStatus === "needed") {
    tone = "bg-danger-soft text-danger";
    label = t("statusChanges");
  } else if (venue.verificationStatus) label = t("statusPending");
  if (!label) return null;
  return <span className={cn("inline-flex h-7 max-w-full items-center whitespace-nowrap rounded-full px-3 text-xs font-extrabold", tone, className)}>{label}</span>;
}

/** Whether OpenState shows anything: not when openNow is unknown, nor when no hours are set (live: openNow false, opensAt null). */
export const hasOpenState = (v: Pick<AdminVenue, "openNow" | "opensAt" | "openingHours">) => v.openNow === true || (v.openNow === false && (!!v.opensAt || !!v.openingHours?.length));

/** "Open · until 05:00" (green) / "Opens at 18:00" (amber), from the server's openNow. */
export async function OpenState({ venue, locale, timeZone, className }: { venue: AdminVenue; locale: Locale; timeZone: string; className?: string }) {
  const t = await getT("wsVenues");
  const tz = venue.timezone ?? timeZone;
  if (venue.openNow === true)
    return <span className={cn("text-[13px] font-bold text-success", className)}>{venue.closesAt ? t("openUntil", { time: formatDate(venue.closesAt, "time", locale, tz) }) : t("openNow")}</span>;
  if (!hasOpenState(venue)) return null;
  if (venue.openNow === false)
    return <span className={cn("text-[13px] font-bold text-warning", className)}>{venue.opensAt ? t("opensAt", { time: formatDate(venue.opensAt, "time", locale, tz) }) : t("closedNow")}</span>;
  return null;
}

export function VenueLogo({ venue, size }: { venue: Pick<AdminVenue, "name" | "logoUrl">; size: number }) {
  const style = { width: size, height: size };
  if (venue.logoUrl) return <img src={venue.logoUrl} alt="" style={style} className="shrink-0 rounded-full border-4 border-white bg-white object-cover" />;
  return (
    <span aria-hidden style={{ ...style, fontSize: Math.round(size * 0.3) }} className="flex shrink-0 items-center justify-center rounded-full border-4 border-white bg-wine font-extrabold text-white">
      {initialsOf(venue.name)}
    </span>
  );
}

export function addressLine(v: AdminVenue) {
  return [v.addressLine1, v.area ?? [v.postalCode, v.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

/** Venue card on the Venues list (design S_WsVenues). */
export async function VenueCard({ venue, locale, timeZone }: { venue: AdminVenue; locale: Locale; timeZone: string }) {
  const t = await getT("wsVenues");
  const cat = toCategory(venue.venueType);
  const catLabel = cat ? t(`cat_${cat}`) : humanizeType(venue.venueType);
  const stat = (value: string, label: string) => (
    <span className="flex min-w-0 flex-col rounded-[14px] bg-bg p-2.5">
      <span className="truncate text-lg font-extrabold tabular">{value}</span>
      <span className="truncate text-xs text-muted">{label}</span>
    </span>
  );
  return (
    <Link href={`/workspace/venues/${venue.id}`} aria-label={t("openVenue", { name: venue.name })} className="flex min-w-0 flex-col overflow-hidden rounded-card bg-surface text-ink no-underline shadow-[0_4px_16px_rgba(20,18,31,0.05)] transition-shadow hover:text-ink hover:shadow-[var(--shadow-pop)]">
      <span className={cn("relative block h-[150px]", !venue.coverImageUrl && "art-stripes-wine")}>
        {venue.coverImageUrl ? <img src={venue.coverImageUrl} alt="" className="absolute inset-0 size-full object-cover" /> : null}
        <span className="absolute right-3.5 top-3.5 max-w-[60%]">
          <VenueStatusBadge venue={venue} />
        </span>
        <span className="absolute -bottom-7 left-4">
          <VenueLogo venue={venue} size={64} />
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-1.5 px-5 pb-5 pt-[38px]">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="min-w-0 truncate text-xl font-extrabold">{venue.name}</span>
          {catLabel ? <span className="shrink-0 whitespace-nowrap rounded-full bg-brand-soft px-2.5 py-1 text-xs font-extrabold text-brand-ink">{catLabel}</span> : null}
        </span>
        {addressLine(venue) ? <span className="truncate text-sm text-muted">{addressLine(venue)}</span> : null}
        <OpenState venue={venue} locale={locale} timeZone={timeZone} />
        <span className="mt-2.5 grid grid-cols-3 gap-2">
          {stat(venue.upcomingEventsCount !== null ? formatNumber(venue.upcomingEventsCount, locale) : "—", t("upcoming"))}
          {stat(venue.followerCount !== null ? formatNumber(venue.followerCount, locale) : "—", t("followers"))}
          {stat(venue.rating ? `★ ${venue.rating.average.toFixed(1)}` : "—", t("rating"))}
        </span>
      </span>
    </Link>
  );
}
