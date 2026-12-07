import { DAYS, shortRange, type OpeningHour } from "./types";

/** Day of week (0 = Sunday) right now in a time zone. */
export function todayIn(timeZone: string, now = new Date()): number {
  const name = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone }).format(now);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
}

/** Week rows, Monday first: `{ day, ranges }` ("23–05", "12–15 · 19–23"), empty = closed. */
export function weekRows(hours: OpeningHour[]) {
  return DAYS.map((day) => ({
    day,
    ranges: hours
      .filter((h) => h.day === day)
      .sort((a, b) => a.opens.localeCompare(b.opens))
      .map((h) => shortRange(h.opens, h.closes)),
  }));
}

/** Short weekday names for a locale, indexed by API day (0 = Sunday). */
export function weekdayNames(locale: "fr" | "en", style: "short" | "long" = "short") {
  const base = new Date(Date.UTC(2026, 0, 4)); // a Sunday
  return Array.from({ length: 7 }, (_, d) =>
    new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { weekday: style, timeZone: "UTC" }).format(new Date(base.getTime() + d * 86400_000)),
  );
}
