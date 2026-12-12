import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

/** Workspace page wrapper: 28/32px padding, 20px gap, max width. */
export function Page({ children, className, width = "wide" }: { children: ReactNode; className?: string; width?: "wide" | "narrow" | "full" }) {
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-5 px-4 pb-16 pt-6 sm:px-8 sm:pt-7", width === "wide" && "max-w-[1320px]", width === "narrow" && "max-w-[880px]", className)}>
      {children}
    </div>
  );
}

/** Breadcrumb + 34px title + sub line, with actions on the right. */
export function PageHeader({ title, sub, crumbs, actions, eyebrow }: { title: ReactNode; sub?: ReactNode; crumbs?: { label: ReactNode; href?: string }[]; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        {crumbs && crumbs.length > 0 ? (
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-muted">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 ? <span aria-hidden>/</span> : null}
                {c.href ? (
                  <Link href={c.href} className="text-muted no-underline hover:text-ink">
                    {c.label}
                  </Link>
                ) : (
                  <span className="font-bold text-ink">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        ) : null}
        {eyebrow ? <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-brand-ink">{eyebrow}</span> : null}
        <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[34px]">{title}</h1>
        {sub ? <p className="m-0 text-sm text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** KPI tile: label, big value, sub line (optionally a link). */
export function Kpi({ label, value, sub, href, tone = "light", className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; href?: string; tone?: "light" | "dark" | "white"; className?: string }) {
  const cls = cn(
    "flex min-w-0 flex-col gap-1.5 rounded-panel p-[18px] no-underline",
    tone === "dark" && "bg-ink-2 text-white hover:text-white",
    tone === "light" && "bg-bg text-ink hover:text-ink",
    tone === "white" && "bg-surface text-ink hover:text-ink",
    className,
  );
  const inner = (
    <>
      <span className={cn("text-xs font-extrabold", tone === "dark" ? "text-brand-tint" : "text-muted")}>{label}</span>
      <span className="truncate text-[28px] font-extrabold tracking-[-0.02em] tabular">{value}</span>
      {sub ? <span className={cn("text-xs font-bold", tone === "dark" ? "text-[#B9B4CC]" : "text-muted")}>{sub}</span> : null}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Underlined tab bar for sub-pages (links or buttons). */
export function Tabs<V extends string>({ value, items, onChange, label }: { value: V; items: { value: V; label: ReactNode; href?: string; count?: number }[]; onChange?: (v: V) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line-soft">
      {items.map((it) => {
        const on = it.value === value;
        const cls = cn(
          "-mb-px flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-[3px] bg-transparent px-3 text-sm font-extrabold no-underline",
          on ? "border-brand text-brand-ink" : "border-transparent text-muted hover:text-ink",
        );
        const count = it.count !== undefined ? <span className="tabular text-xs text-muted">{it.count}</span> : null;
        return it.href ? (
          <Link key={it.value} role="tab" aria-selected={on} href={it.href} className={cls}>
            {it.label}
            {count}
          </Link>
        ) : (
          <button key={it.value} role="tab" type="button" aria-selected={on} onClick={() => onChange?.(it.value)} className={cn(cls, "border-x-0 border-t-0")}>
            {it.label}
            {count}
          </button>
        );
      })}
    </div>
  );
}
