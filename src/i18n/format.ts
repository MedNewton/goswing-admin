import type { Locale } from "./define";

const tag = (l: Locale) => (l === "fr" ? "fr-FR" : "en-GB");
export const DEFAULT_TZ = "Europe/Paris";

/** 1250 cents → "12,50 €" (fr) / "€12.50" (en). `null` → "—". */
export function formatMoney(cents: number | null | undefined, currency = "EUR", locale: Locale = "fr", opts?: { compact?: boolean }) {
  if (cents === null || cents === undefined) return "—";
  const value = cents / 100;
  const whole = (opts?.compact ?? false) || Number.isInteger(value);
  return new Intl.NumberFormat(tag(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value);
}

export function formatNumber(n: number | null | undefined, locale: Locale = "fr") {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat(tag(locale)).format(n);
}

export function formatPercent(ratio: number | null | undefined, locale: Locale = "fr") {
  if (ratio === null || ratio === undefined) return "—";
  return new Intl.NumberFormat(tag(locale), { style: "percent", maximumFractionDigits: 0 }).format(ratio);
}

type DateStyle = "day" | "dayShort" | "dayTime" | "time" | "full" | "monthYear";

const STYLES: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  day: { weekday: "short", day: "numeric", month: "short" }, // "Fri 12 Dec"
  dayShort: { day: "numeric", month: "short" }, // "12 Dec"
  dayTime: { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
  time: { hour: "2-digit", minute: "2-digit" }, // "22:00"
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  monthYear: { month: "long", year: "numeric" },
};

/** ISO string → localized date in the partner's time zone (Paris by default). */
export function formatDate(iso: string | null | undefined, style: DateStyle = "day", locale: Locale = "fr", timeZone = DEFAULT_TZ) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(tag(locale), { ...STYLES[style], timeZone }).format(d);
}

/** "2 min", "3 h", "2 d" style relative time. */
export function formatRelative(iso: string | null | undefined, locale: Locale = "fr", now = Date.now()) {
  if (!iso) return "—";
  const diff = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(tag(locale), { numeric: "auto", style: "short" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(diff, "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return formatDate(iso, "dayShort", locale);
}
