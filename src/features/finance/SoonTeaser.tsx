import type { ReactNode } from "react";
import { Eyebrow } from "@/ui/Card";

export type SoonItem = { icon: ReactNode; title: string; body: string };

/**
 * Feature preview under a Coming soon page: what the section will do, no numbers.
 * Placed after `<ComingSoonPayments/>` / `<ComingSoonPage/>`, it cancels their bottom padding.
 */
export function SoonTeaser({ eyebrow, title, tag, items }: { eyebrow: string; title: string; tag: string; items: SoonItem[] }) {
  return (
    <section aria-label={title} className="mx-auto -mt-16 flex w-full max-w-[1320px] flex-col gap-3 px-4 pb-16 pt-5 sm:px-8">
      <div className="flex flex-col gap-1">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="m-0 text-lg font-extrabold tracking-[-0.01em] text-ink">{title}</h2>
      </div>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-3 p-0">
        {items.map((x) => (
          <li key={x.title} className="flex min-w-0 flex-col gap-3 rounded-card border-[1.5px] border-dashed border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-2">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-surface-2 text-muted">{x.icon}</span>
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-ink">{tag}</span>
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="m-0 text-[15px] font-extrabold text-ink">{x.title}</h3>
              <p className="m-0 text-sm text-muted">{x.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
