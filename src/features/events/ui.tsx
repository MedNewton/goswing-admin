import type { CSSProperties, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/ui";

/*
 * Small controls the events area needs in shapes the UI kit doesn't have
 * (the kit's classes can't be overridden without tailwind-merge).
 */

/** 46px pill search field with a white background (list filters). */
export function SearchBox({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("flex h-[46px] min-w-0 items-center gap-2 rounded-full border-[1.5px] border-line bg-surface px-3.5 focus-within:border-brand", className)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="shrink-0 text-muted">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <input type="search" autoComplete="off" className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-muted" {...rest} />
    </label>
  );
}

const chevron =
  "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%235E5A72' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:12px] bg-[position:right_14px_center] bg-no-repeat";

/** 46px pill select (sort). */
export function PillSelect({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("h-[46px] max-w-full shrink-0 appearance-none rounded-full border-[1.5px] border-line bg-surface pl-4 pr-9 text-sm font-bold text-ink outline-none focus:border-brand", chevron, className)} {...rest}>
      {children}
    </select>
  );
}

/** Progress bar (sold / capacity). */
export function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value * 100) / max)) : 0;
  return (
    <span aria-hidden className={cn("block h-2 overflow-hidden rounded-full bg-surface-2", className)}>
      <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
    </span>
  );
}

/** Label/value row used in detail and settings cards. */
export function KV({ k, v }: { k: ReactNode; v: ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line-soft py-2.5 text-sm last:border-b-0">
      <span className="shrink-0 text-muted">{k}</span>
      <span className="min-w-0 text-right font-bold text-ink">{v}</span>
    </div>
  );
}

/** Striped placeholder art (design) when an event has no cover. */
const STRIPES = [
  ["#2A1C4A", "#36245E"],
  ["#1E2350", "#282E66"],
  ["#5A2A12", "#6E3618"],
  ["#1F3A33", "#284A41"],
  ["#3A2A1A", "#4A3622"],
  ["#4A1630", "#5C1D3C"],
] as const;

export function stripeFor(seed: string, width = 12) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = STRIPES[h % STRIPES.length]!;
  return `repeating-linear-gradient(135deg, ${a} 0 ${width}px, ${b} ${width}px ${width * 2}px)`;
}

/** Cover image (or stripes) as a CSS background. */
export function coverStyle(url: string | null, seed: string, shade = true): CSSProperties {
  const grad = shade ? "linear-gradient(180deg, rgba(20,18,31,0) 35%, rgba(20,18,31,0.88)), " : "";
  return url
    ? { backgroundImage: `${grad}url("${url.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : { background: `${grad}${stripeFor(seed)}` };
}
