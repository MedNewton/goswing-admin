"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/ui/cn";

/** Six one-digit boxes for an email code. Paste fills every box; Backspace moves back. */
export function OtpInput({ value, onChange, onComplete, digitLabel, invalid, disabled, autoFocus }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; digitLabel: (n: number) => string; invalid?: boolean; disabled?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const set = (next: string) => {
    const clean = next.replace(/\D/g, "").slice(0, 6);
    onChange(clean);
    if (clean.length === 6) onComplete?.(clean);
    return clean;
  };

  const onInput = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, "");
    if (!d) return;
    // Typing into a box replaces it; a long value (autofill) fills from here.
    const next = (value.slice(0, i) + d + value.slice(i + d.length)).slice(0, 6);
    const clean = set(next);
    refs.current[Math.min(i + d.length, 5)]?.focus();
    if (clean.length === 6) refs.current[5]?.blur();
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (digits[i]) set(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) {
        set(value.slice(0, i - 1) + value.slice(i));
        refs.current[i - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const d = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!d) return;
    e.preventDefault();
    const clean = set(d);
    refs.current[Math.min(clean.length, 5)]?.focus();
  };

  return (
    <div className="flex gap-2 sm:gap-2.5">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          aria-label={digitLabel(i + 1)}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && i === 0}
          maxLength={i === 0 ? 6 : 1}
          value={d}
          disabled={disabled}
          aria-invalid={invalid ? true : undefined}
          onChange={(e) => onInput(i, e.target.value)}
          onKeyDown={(e) => onKey(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            "h-14 w-full min-w-0 max-w-14 rounded-tile border-2 bg-surface text-center text-[24px] font-extrabold text-ink outline-none transition-colors focus:border-brand sm:h-16",
            invalid ? "border-danger" : d ? "border-brand" : "border-line",
          )}
        />
      ))}
    </div>
  );
}
