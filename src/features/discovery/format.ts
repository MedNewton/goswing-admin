import type { Locale } from "@/i18n/define";
import { DEFAULT_TZ, formatDate, formatMoney, formatNumber } from "@/i18n/format";
import explore from "@/i18n/messages/explore";
import { formatVenueType } from "@/lib/venueTypes";
import { parisDayNumber, parisParts } from "./time";
import type { EventCard, VenueCard } from "./types";

/** Loosely typed `t` of the explore namespace, for keys built at run time. */
export type ExploreT = (key: string, vars?: Record<string, string | number>) => string;

const known = (key: string) => key in explore.en;

export function formatTime(iso: string | null | undefined, locale: Locale) {
  return formatDate(iso, "time", locale);
}

/** "Tonight · 23:00", "Tomorrow · 22:00", "Fri · 23:30", "Sat 19 Dec · 23:30". */
export function whenLabel(iso: string | null, locale: Locale, t: ExploreT, now = new Date()) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = formatTime(iso, locale);
  const diff = parisDayNumber(d) - parisDayNumber(now);
  if (diff <= 0) return t(parisParts(d).h >= 17 || parisParts(d).h < 5 ? "tonightAt" : "todayAt", { time });
  if (diff === 1) return t("tomorrowAt", { time });
  const day =
    diff < 7
      ? new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { weekday: "short", timeZone: DEFAULT_TZ }).format(d)
      : formatDate(iso, "day", locale);
  return t("dayAt", { day: day.charAt(0).toUpperCase() + day.slice(1), time });
}

/** Short relative day for "Next: tonight · …" and "Opens …". */
export function relativeDay(iso: string | null, locale: Locale, t: ExploreT, now = new Date()) {
  return whenLabel(iso, locale, t, now).toLowerCase();
}

export function isLive(e: Pick<EventCard, "status" | "startsAt" | "endsAt">, now = Date.now()) {
  if (e.status === "live") return true;
  if (e.status === "cancelled" || !e.startsAt) return false;
  const s = new Date(e.startsAt).getTime();
  const end = e.endsAt ? new Date(e.endsAt).getTime() : s + 4 * 3_600_000;
  return s <= now && now < end;
}

export function isPast(e: Pick<EventCard, "status" | "startsAt" | "endsAt">, now = Date.now()) {
  if (e.status === "completed") return true;
  const end = e.endsAt ?? e.startsAt;
  return !!end && new Date(end).getTime() < now;
}

/** "From 15 €" / "Free entry" / null when the price is unknown. */
export function priceLabel(e: Pick<EventCard, "fromPriceCents" | "isFree" | "currency">, locale: Locale, t: ExploreT) {
  if (e.isFree) return t("freeEntry");
  if (e.fromPriceCents === null) return null;
  return t("fromPrice", { price: formatMoney(e.fromPriceCents, e.currency, locale) });
}

/** "Organizer @ Venue", or just one of them. */
export function whereLabel(e: Pick<EventCard, "organizerName" | "venueName" | "venueArea" | "venueCity">, t: ExploreT) {
  const venue = e.venueName;
  if (e.organizerName && venue && e.organizerName !== venue) return t("orgAtVenue", { organizer: e.organizerName, venue });
  return [venue ?? e.organizerName, e.venueArea ?? e.venueCity].filter(Boolean).join(" · ");
}

/** First category of the event (party type, then other tags). */
export function categoryLabel(e: Pick<EventCard, "tags">) {
  return e.tags[0] ?? null;
}

export function venueTypeLabel(raw: string | null | undefined, t: ExploreT) {
  if (!raw) return null;
  const key = `vt_${raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_")}`;
  return known(key) ? t(key) : formatVenueType(raw);
}

export function amenityLabel(raw: string, t: ExploreT) {
  const key = `am_${raw.toLowerCase().replace(/[\s-]+/g, "_")}`;
  if (known(key)) return t(key);
  const text = raw.replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function priceLevelLabel(level: number | null, t: ExploreT) {
  return level ? t(`priceLevel_${level}`) : null;
}

/** "Nightclub · €€ · Paris 11e · 0.4 km" */
export function venueLine(v: VenueCard, locale: Locale, t: ExploreT, withDistance = false) {
  return [
    venueTypeLabel(v.venueType, t),
    priceLevelLabel(v.priceLevel, t),
    v.area ?? v.city,
    withDistance && v.distanceKm !== null ? t("distanceKm", { km: new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: 1 }).format(v.distanceKm) }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Open · until 05:00" / "Opens tonight · 18:00" / null when unknown. */
export function openStatus(v: VenueCard, locale: Locale, t: ExploreT): { label: string; open: boolean } | null {
  if (v.openNow === true) return { label: v.closesAt ? t("openUntil", { time: formatTime(v.closesAt, locale) }) : t("openShort"), open: true };
  if (v.openNow === false) return { label: v.nextOpensAt ? t("opensAt", { when: relativeDay(v.nextOpensAt, locale, t) }) : t("closedNow"), open: false };
  return null;
}

export function ratingText(avg: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(avg);
}

/** 2400 → "2.4k" / "2,4 k". */
export function compactNumber(n: number | null, locale: Locale) {
  if (n === null) return "—";
  if (n < 1000) return formatNumber(n, locale);
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function eventHref(e: Pick<EventCard, "id" | "slug">) {
  return `/events/${encodeURIComponent(e.slug ?? e.id)}`;
}

export function venueHref(v: { id: string | null; slug?: string | null }) {
  const key = v.slug ?? v.id;
  return key ? `/venues/${encodeURIComponent(key)}` : null;
}

export function organizerHref(o: { id: string | null; slug?: string | null }) {
  const key = o.slug ?? o.id;
  return key ? `/organizers/${encodeURIComponent(key)}` : null;
}

/** Stable artwork palette per item (the design's striped placeholders). */
export function artIndex(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** JSON for a <script type="application/ld+json"> block (escapes "<"). */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
