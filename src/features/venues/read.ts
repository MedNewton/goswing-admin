/**
 * Tolerant readers for API payloads. The live server sends Phase 3/4 shapes;
 * Phase 5 adds fields. Reading through these keeps missing fields `null`
 * instead of `undefined` and never trusts a type we did not check.
 */

export type Obj = Record<string, unknown>;

export const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
export const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
export const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const items = (v: unknown): unknown[] => (Array.isArray(v) ? v : arr(obj(v).items));

export function rating(v: unknown): { average: number; count: number } | null {
  const o = obj(v);
  const average = num(o.average);
  const count = num(o.count);
  return average !== null && count !== null ? { average, count } : null;
}
