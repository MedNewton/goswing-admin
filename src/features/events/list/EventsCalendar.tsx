import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/define";
import { formatDate } from "@/i18n/format";
import type { T } from "@/i18n/server";
import { cn } from "@/ui";
import { isoToZonedDate, isoToZonedTime } from "../time";
import type { DisplayStatus, EventListItem } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");

const CHIP: Partial<Record<DisplayStatus, string>> = {
  live: "bg-live-soft text-live-ink",
  on_sale: "bg-success-soft text-success",
  scheduled: "bg-brand-soft text-brand-ink",
  draft: "bg-surface-2 text-ink-2",
  pending_venue: "bg-warning-soft text-warning",
  venue_to_choose: "bg-warning-soft text-warning",
  paused: "bg-warning-soft text-warning",
  cancelled: "bg-danger-soft text-danger line-through",
};

/** "YYYY-MM" from the URL, or the current month in the partner's zone. */
export function parseMonth(raw: string | undefined, tz: string, now = Date.now()) {
  if (raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return raw;
  return isoToZonedDate(new Date(now).toISOString(), tz).slice(0, 7);
}

function shift(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Month grid (Monday first). Events land on their start day in the partner's zone. */
export function EventsCalendar({ rows, month, tz, locale, t, hrefFor, now = Date.now() }: { rows: EventListItem[]; month: string; tz: string; locale: Locale; t: T<"wsEvents">; hrefFor: (month: string | null) => string; now?: number }) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  const today = isoToZonedDate(new Date(now).toISOString(), tz);
  const byDay = new Map<string, EventListItem[]>();
  for (const e of rows) {
    const d = isoToZonedDate(e.startsAt, tz);
    if (!d.startsWith(month)) continue;
    byDay.set(d, [...(byDay.get(d) ?? []), e]);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const dows = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))),
  );
  const monthLabel = formatDate(`${month}-15T12:00:00Z`, "monthYear", locale, "UTC");
  const thisMonth = isoToZonedDate(new Date(now).toISOString(), tz).slice(0, 7);
  const empty = byDay.size === 0;
  const nav = "inline-flex size-10 items-center justify-center rounded-full border-[1.5px] border-line bg-surface text-ink no-underline hover:border-line-strong hover:text-ink";

  return (
    <section className="flex flex-col gap-3.5 rounded-card bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <Link href={hrefFor(shift(month, -1))} className={nav} aria-label={t("prevMonth")} scroll={false}>
          <ChevronLeft size={18} aria-hidden />
        </Link>
        <h2 className="m-0 min-w-[150px] text-center text-xl font-extrabold capitalize text-ink">{monthLabel}</h2>
        <Link href={hrefFor(shift(month, 1))} className={nav} aria-label={t("nextMonth")} scroll={false}>
          <ChevronRight size={18} aria-hidden />
        </Link>
        {month !== thisMonth ? (
          <Link href={hrefFor(null)} scroll={false} className="ml-1 text-sm font-extrabold text-brand-ink">
            {t("thisMonth")}
          </Link>
        ) : null}
      </div>
      {empty ? <p className="m-0 text-sm text-muted">{t("calendarEmpty")}</p> : null}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {dows.map((d) => (
          <span key={d} className="truncate p-1 text-[11px] font-extrabold uppercase text-muted sm:p-1.5 sm:text-xs">
            {d}
          </span>
        ))}
        {Array.from({ length: total }, (_, i) => {
          const day = i - lead + 1;
          if (day < 1 || day > daysInMonth) return <span key={i} aria-hidden className="min-h-16 rounded-tile bg-bg/40 sm:min-h-[104px]" />;
          const date = `${month}-${pad(day)}`;
          const list = byDay.get(date) ?? [];
          const shown = list.slice(0, 2);
          return (
            <div key={i} className={cn("flex min-h-16 min-w-0 flex-col gap-1 rounded-tile p-1 sm:min-h-[104px] sm:p-1.5", date === today ? "bg-brand-soft/60 ring-1 ring-brand-tint" : "bg-bg")}>
              <span className={cn("text-xs font-extrabold", date === today ? "text-brand-ink" : "text-muted")}>{day}</span>
              {shown.map((e) => (
                <Link
                  key={e.id}
                  href={`/workspace/events/${e.id}`}
                  title={`${isoToZonedTime(e.startsAt, tz)} · ${e.title}`}
                  className={cn("block truncate rounded-md px-1 py-0.5 text-[10px] font-extrabold no-underline hover:opacity-85 sm:px-1.5 sm:text-xs", CHIP[e.displayStatus] ?? "bg-surface-2 text-ink-2")}
                >
                  <span className="max-sm:hidden">{isoToZonedTime(e.startsAt, tz)} </span>
                  {e.title}
                </Link>
              ))}
              {list.length > shown.length ? <span className="px-1 text-[10px] font-bold text-muted sm:text-xs">{t("moreInDay", { count: list.length - shown.length })}</span> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
