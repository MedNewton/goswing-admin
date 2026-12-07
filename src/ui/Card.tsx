import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/** White rounded section (28px radius, 24px padding), the design's main container. */
export function Card({ className, padding = "md", ...rest }: HTMLAttributes<HTMLElement> & { padding?: "none" | "sm" | "md" | "lg" }) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-3.5 rounded-card bg-surface",
        padding === "sm" && "p-4",
        padding === "md" && "p-6",
        padding === "lg" && "p-7",
        className,
      )}
      {...rest}
    />
  );
}

/** Card title row: title (+ optional sub line) on the left, actions on the right. */
export function CardHeader({ title, sub, actions, eyebrow, as: H = "h2" }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; as?: "h2" | "h3" }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <H className="m-0 text-lg font-extrabold tracking-[-0.01em] text-ink">{title}</H>
        {sub ? <p className="m-0 text-sm text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Small uppercase label ("LIVE TONIGHT", "STEP 2 OF 5"). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("text-xs font-extrabold uppercase tracking-[0.08em] text-muted", className)}>{children}</span>;
}

/** Light grey tile used inside cards (stats, sub-panels). */
export function Tile({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex min-w-0 flex-col gap-1.5 rounded-tile bg-bg p-4", className)} {...rest} />;
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("m-0 h-px border-none bg-line-soft", className)} />;
}
