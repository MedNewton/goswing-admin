"use client";

import { useId, type ReactNode } from "react";
import { cn } from "./cn";

/** On/off switch with a label and optional description. */
export function Toggle({ checked, onChange, label, description, disabled, className }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; description?: ReactNode; disabled?: boolean; className?: string }) {
  const id = useId();
  const sw = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full border-none transition-colors disabled:opacity-50", checked ? "bg-brand" : "bg-line-strong")}
    >
      <span className={cn("absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-[left]", checked ? "left-[23px]" : "left-[3px]")} />
    </button>
  );
  if (!label) return sw;
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <label htmlFor={id} className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-extrabold text-ink">{label}</span>
        {description ? <span className="text-[13px] text-muted">{description}</span> : null}
      </label>
      {sw}
    </div>
  );
}

/** Square checkbox with label. */
export function Checkbox({ checked, onChange, label, description, disabled, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean; className?: string }) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand" />
      <label htmlFor={id} className="flex min-w-0 flex-col gap-0.5 text-sm">
        <span className="font-bold text-ink">{label}</span>
        {description ? <span className="text-[13px] text-muted">{description}</span> : null}
      </label>
    </div>
  );
}

/** Big selectable cards (radio group), e.g. "Venue / Organizer" or ticket kinds. */
export function ChoiceCards<V extends string>({ value, onChange, options, label, columns = 2 }: { value: V | null; onChange: (v: V) => void; options: { value: V; title: ReactNode; description?: ReactNode; icon?: ReactNode; disabled?: boolean }[]; label: string; columns?: 1 | 2 | 3 }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-3", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3")}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-w-0 items-start gap-3 rounded-panel border-[1.5px] p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45",
              on ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
            )}
          >
            {o.icon ? <span className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-surface text-brand-ink">{o.icon}</span> : null}
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-[15px] font-extrabold text-ink">{o.title}</span>
              {o.description ? <span className="text-[13px] leading-snug text-muted">{o.description}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
