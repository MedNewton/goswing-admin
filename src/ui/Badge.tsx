import type { ReactNode } from "react";
import { cn } from "./cn";

export type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "live" | "dark" | "outline";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-2 text-ink-2",
  brand: "bg-brand-soft text-brand-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  live: "bg-live-soft text-live-ink",
  dark: "bg-ink text-white",
  outline: "bg-surface text-ink-2 border border-line",
};

/** Status pill ("On sale", "Pending venue", "Checked in 2/6"). Text never wraps. */
export function Badge({ tone = "neutral", children, dot, className, size = "md" }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-extrabold",
        size === "md" ? "h-7 px-3 text-xs" : "h-6 px-2.5 text-[11px]",
        TONES[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden className="size-2 shrink-0 rounded-full bg-current" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Small red unread dot / counter. */
export function CountDot({ count, className }: { count?: number; className?: string }) {
  if (count === undefined) return <span aria-hidden className={cn("size-[9px] rounded-full border-2 border-surface bg-live", className)} />;
  if (count <= 0) return null;
  return (
    <span className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-live px-1.5 text-[11px] font-extrabold text-white tabular", className)}>
      {count > 99 ? "99+" : count}
    </span>
  );
}
