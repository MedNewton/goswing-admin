import type { KeyOf, Vars } from "@/i18n/define";
import type { Registry } from "@/i18n/registry";
import type { SeriesResult } from "./types";

type TEvents = (key: KeyOf<Registry["wsEvents"]>, vars?: Vars) => string;
type ReasonKey = "reasonTierInUse" | "reasonHasBookings" | "reasonStarted" | "reasonInvalid" | "reasonUnknown";

/** Route 272 `skipped[].reason` → label key. Unknown codes get a neutral label. */
export function reasonKey(reason: string): ReasonKey {
  if (/tier_in_use|capacity_below_sold|has_sales/i.test(reason)) return "reasonTierInUse";
  if (/booking|reservation/i.test(reason)) return "reasonHasBookings";
  if (/started|live|completed|cancelled|past/i.test(reason)) return "reasonStarted";
  if (/invalid|validation/i.test(reason)) return "reasonInvalid";
  return "reasonUnknown";
}

/** One line for a toast: "5 dates updated · 1 skipped: a ticket type has sales". */
export function seriesSummary(t: TEvents, r: SeriesResult): string {
  const parts: string[] = [];
  if (r.updated.length) parts.push(t("resUpdated", { count: r.updated.length }));
  if (r.deleted.length) parts.push(t("resDeleted", { count: r.deleted.length }));
  if (r.kept.length) parts.push(t("resKept", { count: r.kept.length }));
  if (r.skipped.length) {
    const reasons = [...new Set(r.skipped.map((s) => t(reasonKey(s.reason))))].join(", ");
    parts.push(t("resSkipped", { count: r.skipped.length, reasons }));
  }
  return parts.length ? parts.join(" · ") : t("resNothing");
}

/** Server action error code → wsEvents key, for routes 272 / 273. */
export function seriesErrorKey(code: string) {
  if (code === "freq_locked") return "seriesFreqLocked" as const;
  if (code === "invalid_tier" || code === "tier_in_use") return "seriesInvalidTier" as const;
  if (code === "not_found") return "seriesNotFound" as const;
  if (code === "missing") return "actionMissing" as const;
  if (code === "forbidden" || code === "forbidden_permission" || code === "not_event_host") return "forbidden" as const;
  return "actionError" as const;
}
