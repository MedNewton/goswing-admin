/**
 * Date helpers for the event screens. Everything is computed in the partner's
 * time zone (not the browser's or the server's), so server and client render
 * the same values and a Paris event stays at 23:00 wherever the admin is.
 */

const pad = (n: number) => String(n).padStart(2, "0");

type Parts = { y: number; m: number; d: number; h: number; min: number; wd: number };

const WD: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 };

function partsIn(date: Date, timeZone: string): Parts {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(date)) p[x.type] = x.value;
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour) % 24, min: Number(p.minute), wd: WD[p.weekday ?? "Mon"] ?? 1 };
}

/** Offset of `timeZone` from UTC at `date`, in minutes. */
function offsetMinutes(date: Date, timeZone: string) {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  return Math.round((asUtc - Math.floor(date.getTime() / 60000) * 60000) / 60000);
}

/** ISO → "YYYY-MM-DDTHH:mm" in `timeZone` ("" when empty or invalid). */
export function isoToZonedInput(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = partsIn(d, timeZone);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;
}

/** "YYYY-MM-DDTHH:mm" in `timeZone` → ISO (null when empty or invalid). */
export function zonedInputToIso(value: string | null | undefined, timeZone: string): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  let t = guess - offsetMinutes(new Date(guess), timeZone) * 60000;
  // Second pass handles DST boundaries.
  t = guess - offsetMinutes(new Date(t), timeZone) * 60000;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** ISO → "HH:mm" in `timeZone`. */
export function isoToZonedTime(iso: string | null | undefined, timeZone: string): string {
  const v = isoToZonedInput(iso, timeZone);
  return v ? v.slice(11, 16) : "";
}

/** ISO → "YYYY-MM-DD" in `timeZone`. */
export function isoToZonedDate(iso: string | null | undefined, timeZone: string): string {
  const v = isoToZonedInput(iso, timeZone);
  return v ? v.slice(0, 10) : "";
}

function addDaysToDate(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d! + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/**
 * A time of day ("23:00") placed relative to an anchor instant:
 * `before` = the latest such instant at or before the anchor (doors open),
 * `after` = the earliest such instant at or after the anchor (last entry).
 */
export function timeNear(anchorIso: string | null, time: string, direction: "before" | "after", timeZone: string): string | null {
  if (!anchorIso || !/^\d{2}:\d{2}$/.test(time)) return null;
  const date = isoToZonedDate(anchorIso, timeZone);
  const same = zonedInputToIso(`${date}T${time}`, timeZone);
  if (!same) return null;
  const anchor = new Date(anchorIso).getTime();
  const t = new Date(same).getTime();
  if (direction === "before") return t <= anchor ? same : zonedInputToIso(`${addDaysToDate(date, -1)}T${time}`, timeZone);
  return t >= anchor ? same : zonedInputToIso(`${addDaysToDate(date, 1)}T${time}`, timeZone);
}

/**
 * Local dates an event runs on (§ G.5 `eventDays`): every date from start to
 * end, not counting the end date when the party ends before 08:00.
 */
export function eventDays(startIso: string | null, endIso: string | null, timeZone: string): string[] {
  if (!startIso) return [];
  const first = isoToZonedDate(startIso, timeZone);
  if (!endIso) return [first];
  const endLocal = isoToZonedInput(endIso, timeZone);
  let last = endLocal.slice(0, 10);
  if (Number(endLocal.slice(11, 13)) < 8) last = addDaysToDate(last, -1);
  const days: string[] = [];
  for (let d = first; d <= last && days.length < 31; d = addDaysToDate(d, 1)) days.push(d);
  return days.length ? days : [first];
}

/** Following occurrence dates for the "Repeat" preview (§ G.16). */
export function nextOccurrences(startLocal: string, freq: "weekly" | "biweekly" | "monthly", until: string | null, max = 26): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(startLocal);
  if (!m) return [];
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const out: string[] = [];
  const base = new Date(Date.UTC(y, mo, d));
  const limit = new Date(Date.UTC(y, mo + 6, d)); // 6 months ahead at most
  const untilDate = until ? new Date(`${until}T00:00:00Z`) : null;
  if (freq === "monthly") {
    const wd = base.getUTCDay();
    const nth = Math.ceil(d / 7);
    for (let i = 1; out.length < max; i++) {
      const first = new Date(Date.UTC(y, mo + i, 1));
      const offset = (wd - first.getUTCDay() + 7) % 7;
      let day = 1 + offset + (nth - 1) * 7;
      const dim = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      while (day > dim) day -= 7;
      const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day));
      if (next > limit || (untilDate && next > untilDate)) break;
      out.push(next.toISOString().slice(0, 10));
    }
    return out;
  }
  const step = freq === "weekly" ? 7 : 14;
  for (let i = 1; out.length < max; i++) {
    const next = new Date(base.getTime() + i * step * 86400000);
    if (next > limit || (untilDate && next > untilDate)) break;
    out.push(next.toISOString().slice(0, 10));
  }
  return out;
}

/** "YYYY-MM-DD" → a Date at noon UTC (safe to format as a calendar day in any zone). */
export function dateOnly(date: string) {
  return new Date(`${date}T12:00:00Z`);
}

export { addDaysToDate };
