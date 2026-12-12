"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";

export type MenuItem =
  | { kind?: "item"; label: ReactNode; onSelect?: () => void; href?: string; icon?: ReactNode; danger?: boolean; disabled?: boolean; hint?: ReactNode }
  | { kind: "divider" }
  | { kind: "heading"; label: ReactNode };

/** Dropdown menu anchored to its trigger. `trigger` receives the open state and a toggle. */
export function Menu({ trigger, items, align = "end", label, width = 240 }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; items: MenuItem[]; align?: "start" | "end"; label: string; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open ? (
        <div role="menu" aria-label={label} style={{ width }} className={cn("absolute top-[calc(100%+6px)] z-[900] flex max-w-[calc(100vw-32px)] flex-col gap-0.5 rounded-tile border border-line-soft bg-surface p-1.5 shadow-[var(--shadow-pop)]", align === "end" ? "right-0" : "left-0")}>
          {items.map((it, i) => {
            if (it.kind === "divider") return <div key={i} role="separator" className="mx-1.5 my-1 h-px bg-line-soft" />;
            if (it.kind === "heading") return <div key={i} role="presentation" className="px-3 pb-1 pt-2.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">{it.label}</div>;
            const cls = cn(
              "flex min-h-10 w-full items-center gap-2.5 rounded-field border-none bg-transparent px-3 text-left text-sm font-bold no-underline disabled:cursor-not-allowed disabled:opacity-45",
              it.danger ? "text-danger hover:bg-danger-soft hover:text-danger" : "text-ink hover:bg-bg hover:text-ink",
            );
            const inner = (
              <>
                {it.icon ? <span className="flex shrink-0">{it.icon}</span> : null}
                <span className="min-w-0 flex-1 truncate">{it.label}</span>
                {it.hint ? <span className="shrink-0 text-xs font-semibold text-muted">{it.hint}</span> : null}
              </>
            );
            return it.href ? (
              <Link key={i} role="menuitem" href={it.href} className={cls} onClick={() => setOpen(false)}>
                {inner}
              </Link>
            ) : (
              <button key={i} role="menuitem" type="button" disabled={it.disabled} className={cls} onClick={() => { setOpen(false); it.onSelect?.(); }}>
                {inner}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
