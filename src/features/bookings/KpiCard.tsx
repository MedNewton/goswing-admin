import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/ui/cn";

export type KpiTone = "brand" | "success" | "warning" | "live" | "danger" | "neutral";

const TAG: Record<KpiTone, string> = {
  brand: "bg-brand-soft text-brand-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  live: "bg-live-soft text-live-ink",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-surface-2 text-ink-2",
};

/** White KPI tile with a coloured label pill (Bookings, Guests, Check-in & door). */
export function KpiCard({ label, value, sub, tone = "brand", bar, href, className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: KpiTone; bar?: number | null; href?: string; className?: string }) {
  const inner = (
    <>
      <span className={cn("max-w-full self-start truncate rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.06em]", TAG[tone])}>{label}</span>
      <span className="truncate text-[26px] font-extrabold tracking-[-0.02em] text-ink tabular">{value}</span>
      {sub ? <span className="text-xs font-bold text-muted">{sub}</span> : null}
      {bar !== undefined && bar !== null ? (
        <span className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(0, Math.min(100, bar))}%` }} />
        </span>
      ) : null}
    </>
  );
  const cls = cn("flex min-w-0 flex-col gap-1.5 rounded-panel bg-surface p-[18px] no-underline", href && "transition-shadow hover:shadow-[var(--shadow-pop)]", className);
  return href ? (
    <Link href={href} className={cn(cls, "text-ink hover:text-ink")}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Responsive KPI row: 2 columns on phones, auto-fit on wider screens. */
export function KpiRow({ children, min = 160 }: { children: ReactNode; min?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(var(--kpi-min),1fr))]" style={{ ["--kpi-min" as string]: `${min}px` }}>
      {children}
    </div>
  );
}
