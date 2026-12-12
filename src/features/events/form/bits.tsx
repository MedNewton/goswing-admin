"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/ui";

/** One numbered form section (anchor target for the side nav). */
export function Section({ id, step, eyebrow, title, sub, aside, children }: { id: string; step: number; eyebrow: string; title: string; sub?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-card bg-surface p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-brand-ink">
            {step} · {eyebrow}
          </span>
          <h2 id={`${id}-title`} className="m-0 text-[22px] font-extrabold tracking-[-0.01em] text-ink">
            {title}
          </h2>
          {sub ? <p className="m-0 text-sm text-muted">{sub}</p> : null}
        </div>
        {aside}
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

/** − n + control. */
export function Stepper({ value, onChange, min, max, label, suffix }: { value: number; onChange: (v: number) => void; min: number; max: number; label: string; suffix?: string }) {
  const btn = "inline-flex size-9 items-center justify-center rounded-full border-[1.5px] border-line bg-surface text-ink hover:border-line-strong disabled:opacity-40";
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-2">
      <button type="button" className={btn} aria-label={`${label} −`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={14} aria-hidden />
      </button>
      <span className="min-w-8 text-center text-base font-extrabold text-ink tabular" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} aria-label={`${label} +`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={14} aria-hidden />
      </button>
      {suffix ? <span className="text-sm font-semibold text-muted">{suffix}</span> : null}
    </div>
  );
}

/** Pale panel used for option groups inside a section. */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex flex-col gap-4 rounded-panel bg-bg p-4 sm:p-5", className)}>{children}</div>;
}

/** Small label above a group of controls that are not a single input. */
export function GroupLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[13px] font-extrabold text-ink">{children}</span>
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  );
}
