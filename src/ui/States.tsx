import type { ReactNode } from "react";
import { cn } from "./cn";

/** Empty list / first-use state: icon, title, text, actions. */
export function EmptyState({ icon, title, children, actions, className, compact }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; actions?: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 text-center", compact ? "px-4 py-8" : "px-6 py-14", className)}>
      {icon ? <span className="flex size-14 items-center justify-center rounded-panel bg-brand-soft text-brand-ink">{icon}</span> : null}
      <h2 className={cn("m-0 font-extrabold tracking-[-0.02em] text-ink", compact ? "text-lg" : "text-[24px]")}>{title}</h2>
      {children ? <div className="max-w-[460px] text-sm leading-relaxed text-muted">{children}</div> : null}
      {actions ? <div className="mt-1 flex flex-wrap justify-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Inline notice bar (info / warning / danger / success). */
export function Notice({ tone = "info", title, children, actions, className }: { tone?: "info" | "warning" | "danger" | "success"; title?: ReactNode; children?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-panel px-5 py-4",
        tone === "info" && "bg-brand-soft",
        tone === "warning" && "bg-warning-soft",
        tone === "danger" && "bg-danger-soft",
        tone === "success" && "bg-success-soft",
        className,
      )}
    >
      <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
        {title ? <b className="text-sm text-ink">{title}</b> : null}
        {children ? <span className="text-[13px] leading-relaxed text-ink-3">{children}</span> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-tile bg-surface-2", className)} />;
}
