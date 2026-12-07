"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Filter chip. `variant="solid"` = filled violet when on (filters);
 * `variant="soft"` = pale violet when on (options inside forms).
 */
export function Chip({ on, variant = "solid", className, children, count, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean; variant?: "solid" | "soft"; count?: number; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3.5 text-[13px] font-extrabold transition-colors",
        variant === "solid"
          ? on
            ? "border-brand bg-brand text-white"
            : "border-line bg-surface text-ink-2 hover:border-line-strong"
          : on
            ? "border-brand bg-brand-soft text-brand-ink"
            : "border-line bg-surface text-ink hover:border-line-strong",
        className,
      )}
      {...rest}
    >
      {children}
      {count !== undefined ? <span className={cn("tabular", on && variant === "solid" ? "text-white/80" : "text-muted")}>{count}</span> : null}
    </button>
  );
}

/** Horizontal row of chips that scrolls instead of wrapping on small screens. */
export function ChipRow({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5", className)}>
      {children}
    </div>
  );
}

/** Segmented control (FR/EN, Day/Week/Month). */
export function Segmented<V extends string>({ value, onChange, options, label, size = "md", className }: { value: V; onChange: (v: V) => void; options: { value: V; label: ReactNode }[]; label: string; size?: "sm" | "md"; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex shrink-0 gap-0.5 rounded-full bg-surface-2 p-[3px]", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "whitespace-nowrap rounded-full border-none px-3 font-extrabold transition-colors",
              size === "md" ? "h-[38px] text-[13px]" : "h-8 text-xs",
              on ? "bg-surface text-ink shadow-[0_1px_3px_rgba(20,18,31,0.12)]" : "bg-transparent text-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
