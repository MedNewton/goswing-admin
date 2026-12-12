import { cn } from "@/ui/cn";

/**
 * Small inline-SVG charts (no chart library). Server-renderable. Each chart
 * has an accessible label and a visually hidden table with the numbers.
 */

export type BarDatum = { label: string; value: number; display?: string; highlight?: boolean };

function SrTable({ caption, data }: { caption: string; data: { label: string; display: string }[] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>
        {data.map((d, i) => (
          <tr key={i}>
            <th scope="row">{d.label}</th>
            <td>{d.display}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Vertical bars with labels under each bar (arrivals by hour, bookings by day). */
export function BarChart({ data, label, height = 180, className, everyNthLabel = 1 }: { data: BarDatum[]; label: string; height?: number; className?: string; everyNthLabel?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className={cn("m-0 flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-end gap-1.5" style={{ height }} aria-hidden>
        {data.map((d, i) => (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            {d.highlight ? <span className="text-[11px] font-extrabold text-brand-ink tabular">{d.display ?? d.value}</span> : null}
            <span
              title={`${d.label}: ${d.display ?? d.value}`}
              className={cn("block w-full rounded-t-[8px] rounded-b-[3px]", d.highlight ? "bg-brand" : "bg-brand-tint")}
              style={{ height: `${Math.max(d.value > 0 ? 3 : 0, Math.round((d.value / max) * (height - 22)))}px` }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {data.map((d, i) => (
          <span key={i} className="min-w-0 flex-1 truncate text-center text-[11px] font-bold text-muted tabular">
            {i % everyNthLabel === 0 ? d.label : ""}
          </span>
        ))}
      </div>
      <SrTable caption={label} data={data.map((d) => ({ label: d.label, display: d.display ?? String(d.value) }))} />
    </figure>
  );
}

/** Line + area chart over a series (revenue / bookings over time). */
export function LineChart({ data, label, height = 180, className, everyNthLabel = 1 }: { data: BarDatum[]; label: string; height?: number; className?: string; everyNthLabel?: number }) {
  const W = 600;
  const H = 160;
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = data.length > 1 ? W / (data.length - 1) : W;
  const pts = data.map((d, i) => [data.length > 1 ? i * step : W / 2, H - 8 - (d.value / max) * (H - 24)] as const);
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = pts.length ? `${line} L${(pts[pts.length - 1]?.[0] ?? 0).toFixed(1)},${H} L${(pts[0]?.[0] ?? 0).toFixed(1)},${H} Z` : "";
  return (
    <figure className={cn("m-0 flex min-w-0 flex-col gap-2", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full" style={{ height }} aria-hidden>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="var(--color-line-soft)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {area ? <path d={area} fill="var(--color-brand-soft)" /> : null}
        {line ? <path d={line} fill="none" stroke="var(--color-brand)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /> : null}
      </svg>
      <div className="flex justify-between gap-1" aria-hidden>
        {data.map((d, i) =>
          i % everyNthLabel === 0 || i === data.length - 1 ? (
            <span key={i} className="truncate text-[11px] font-bold text-muted tabular">
              {d.label}
            </span>
          ) : null,
        )}
      </div>
      <SrTable caption={label} data={data.map((d) => ({ label: d.label, display: d.display ?? String(d.value) }))} />
    </figure>
  );
}

/** Horizontal progress bars with label and value (sales by ticket type, sources). */
export function HBars({ rows, label }: { rows: { label: string; value: string; pct: number; muted?: boolean }[]; label: string }) {
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((r, i) => (
        <li key={i} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-bold text-ink">{r.label}</span>
            <span className="shrink-0 font-extrabold text-ink-2 tabular">{r.value}</span>
          </div>
          <span className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <span className={cn("block h-full rounded-full", r.muted ? "bg-brand-tint" : "bg-brand")} style={{ width: `${Math.max(0, Math.min(100, r.pct))}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Donut for a split (e.g. online vs door revenue). */
export function Donut({ parts, label, size = 132 }: { parts: { label: string; value: number; display: string; color: string }[]; label: string; size?: number }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <figure className="m-0 flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="-rotate-90">
        <circle cx={50} cy={50} r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth={14} />
        {total > 0
          ? parts.map((p, i) => {
              const len = (p.value / total) * c;
              const el = <circle key={i} cx={50} cy={50} r={r} fill="none" stroke={p.color} strokeWidth={14} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />;
              offset += len;
              return el;
            })
          : null}
      </svg>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
        {parts.map((p, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: p.color }} aria-hidden />
            <span className="text-ink-2">{p.label}</span>
            <span className="font-extrabold text-ink tabular">{p.display}</span>
          </li>
        ))}
      </ul>
      <SrTable caption={label} data={parts.map((p) => ({ label: p.label, display: p.display }))} />
    </figure>
  );
}
