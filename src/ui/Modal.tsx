"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";

/**
 * Centered dialog (bottom sheet on phones). Closes on Escape and scrim click.
 * Keep actions in `footer` so they stay visible when the body scrolls.
 */
export function Modal({ open, onClose, title, sub, children, footer, size = "md", tone, closeLabel = "Close" }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg"; tone?: "danger"; closeLabel?: string }) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-[rgba(20,18,31,0.48)] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-card bg-surface shadow-[var(--shadow-modal)] outline-none sm:rounded-card",
          size === "sm" && "sm:max-w-[440px]",
          size === "md" && "sm:max-w-[560px]",
          size === "lg" && "sm:max-w-[760px]",
        )}
      >
        <div className="flex items-start gap-3 px-6 pb-2 pt-6">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id={titleId} className={cn("m-0 text-[22px] font-extrabold tracking-[-0.02em]", tone === "danger" ? "text-danger" : "text-ink")}>
              {title}
            </h2>
            {sub ? <p className="m-0 text-sm text-muted">{sub}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="flex size-10 shrink-0 items-center justify-center rounded-full border-none bg-surface-2 text-xl font-bold text-ink hover:bg-line-soft">
            ×
          </button>
        </div>
        {children ? <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">{children}</div> : null}
        {footer ? <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft px-6 py-4">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
