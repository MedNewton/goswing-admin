/**
 * Time windows for the "Tonight / This weekend…" filters, computed in the
 * Europe/Paris time zone on our side (spec § C.4: the API takes `from`/`to`).
 */
import { DEFAULT_TZ } from "@/i18n/format";

export type WhenKey = "tonight" | "tomorrow" | "weekend" | "week";
export const WHEN_KEYS: readonly WhenKey[] = ["tonight", "tomorrow", "weekend", "week"];

export function isWhen(v: string | undefined | null): v is WhenKey {
  return !!v && (WHEN_KEYS as readonly string[]).includes(v);
}

type Parts = { y: number; m: number; d: number; h: number; mi: number; wd: number };

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: DEFAULT_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Wall-clock parts in Paris. `wd`: 0 = Monday … 6 = Sunday. */
export function parisParts(date: Date): Parts & { s: number } {
  const p: Record<string, string> = {};
  for (const x of fmt.formatToParts(date)) p[x.type] = x.value;
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    mi: Number(p.minute),
    s: Number(p.second),
    wd: Math.max(0, WD.indexOf(p.weekday ?? "Mon")),
  };
}

function offsetMs(at: number) {
  const p = parisParts(new Date(at));
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(at / 1000) * 1000;
}

/** Paris wall-clock time → instant. Day overflow (d = 32) is normalised. */
export function parisTime(y: number, m: number, d: number, h = 0, mi = 0): Date {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - offsetMs(guess);
  const again = guess - offsetMs(t);
  if (again !== t) t = again;
  return new Date(t);
}

/** Calendar day number (days since epoch) of a Paris date, for day differences. */
export function parisDayNumber(date: Date) {
  const p = parisParts(date);
  return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86_400_000);
}

export type Window = { from: Date; to: Date };

/** The filter window. Nights run until 06:00 the next morning. */
export function windowFor(when: WhenKey, now = new Date()): Window {
  const p = parisParts(now);
  const at = (dayOffset: number, h: number) => parisTime(p.y, p.m, p.d + dayOffset, h);
  switch (when) {
    case "tonight":
      return { from: now, to: at(p.h < 6 ? 0 : 1, 6) };
    case "tomorrow":
      return { from: at(1, 6), to: at(2, 6) };
    case "weekend": {
      // Friday 18:00 → Monday 06:00. From Friday evening on, it starts now.
      // wd: Mon 0 … Fri 4, Sat 5, Sun 6.
      const toFriday = p.wd === 5 ? -1 : p.wd === 6 ? -2 : 4 - p.wd;
      const fri = at(toFriday, 18);
      const mon = at(toFriday + 3, 6);
      return { from: fri.getTime() < now.getTime() ? now : fri, to: mon };
    }
    case "week":
      return { from: now, to: new Date(now.getTime() + 7 * 86_400_000) };
  }
}

/** A single picked date (YYYY-MM-DD): 06:00 that day → 06:00 the next. */
export function windowForDate(iso: string): Window | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { from: parisTime(y, mo, d, 6), to: parisTime(y, mo, d + 1, 6) };
}

/** True when [start, end) overlaps the window (end defaults to start + 4 h). */
export function overlaps(startsAt: string | null, endsAt: string | null, w: Window) {
  if (!startsAt) return false;
  const s = new Date(startsAt).getTime();
  if (Number.isNaN(s)) return false;
  const e = endsAt ? new Date(endsAt).getTime() : s + 4 * 3_600_000;
  return s < w.to.getTime() && (Number.isNaN(e) ? s : e) > w.from.getTime();
}
