import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Responsive data list: a table on wide screens, stacked rows on phones.
 * Columns marked `hideOnMobile` are dropped below 768px.
 */
export type Column<R> = { key: string; header: ReactNode; cell: (row: R) => ReactNode; className?: string; hideOnMobile?: boolean; align?: "left" | "right" };

export function DataList<R>({ rows, columns, rowKey, rowHref, empty, caption }: { rows: R[]; columns: Column<R>[]; rowKey: (r: R) => string; rowHref?: (r: R) => string | undefined; empty?: ReactNode; caption?: string }) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn("whitespace-nowrap border-b border-line-soft px-3 pb-3 text-left text-xs font-extrabold uppercase tracking-[0.06em] text-muted", c.hideOnMobile && "max-md:hidden", c.align === "right" && "text-right", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const href = rowHref?.(r);
            return (
              <tr key={rowKey(r)} className={cn("group", href && "relative cursor-pointer [transform:translateZ(0)]")}>
                {columns.map((c, i) => (
                  <td key={c.key} className={cn("border-b border-line-soft px-3 py-3.5 align-middle text-ink group-hover:bg-bg/60", c.hideOnMobile && "max-md:hidden", c.align === "right" && "text-right", c.className)}>
                    {href && i === 0 ? (
                      <Link href={href} className="font-extrabold text-ink no-underline after:absolute after:inset-0 hover:text-brand-ink">
                        {c.cell(r)}
                      </Link>
                    ) : (
                      c.cell(r)
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Simple vertical list of rows separated by dividers (notifications, feeds). */
export function Rows({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("m-0 flex list-none flex-col divide-y divide-line-soft p-0", className)}>{children}</ul>;
}

/** Star rating display (4.7 → ★★★★☆). */
export function Stars({ value, size = 14, label }: { value: number; size?: number; label?: string }) {
  const full = Math.round(value);
  return (
    <span role="img" aria-label={label ?? `${value} / 5`} className="inline-flex gap-0.5 text-[#F5A524]" style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden className={i <= full ? "" : "text-line-strong"}>
          ★
        </span>
      ))}
    </span>
  );
}
