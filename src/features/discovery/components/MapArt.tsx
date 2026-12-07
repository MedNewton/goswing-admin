import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/ui";

export type MapPin = { id: string; lat: number; lng: number; label: string; live?: boolean; href?: string; title?: string };

/**
 * Static map artwork (map-placeholder.html): stripes, no map SDK. Pins are laid
 * out from their coordinates inside the bounding box of all pins.
 */
export function MapArt({ pins = [], label, caption, tone = "light", className, children }: { pins?: MapPin[]; label: string; caption?: string; tone?: "light" | "night"; className?: string; children?: ReactNode }) {
  const lats = pins.map((p) => p.lat);
  const lngs = pins.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const pos = (p: MapPin) => ({
    left: `${pins.length < 2 || maxLng === minLng ? 50 : 10 + ((p.lng - minLng) / (maxLng - minLng)) * 80}%`,
    top: `${pins.length < 2 || maxLat === minLat ? 50 : 10 + ((maxLat - p.lat) / (maxLat - minLat)) * 80}%`,
  });
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "relative overflow-hidden",
        tone === "light"
          ? "bg-[repeating-linear-gradient(135deg,var(--color-surface-3)_0_16px,var(--color-line-soft)_16px_32px)]"
          : "bg-[repeating-linear-gradient(135deg,#1E2266_0_22px,#272C7C_22px_44px)]",
        className,
      )}
    >
      {pins.map((p) => {
        const cls = cn(
          "absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-extrabold text-white no-underline shadow-[var(--shadow-pop)] hover:text-white",
          p.live ? "bg-live" : "bg-brand",
        );
        return p.href ? (
          <Link key={p.id} href={p.href} title={p.title} className={cls} style={pos(p)}>
            {p.label}
          </Link>
        ) : (
          <span key={p.id} className={cls} style={pos(p)}>
            {p.label}
          </span>
        );
      })}
      {children}
      {caption ? <span className="absolute bottom-3 right-4 font-mono text-[11px] text-muted">{caption}</span> : null}
    </div>
  );
}

/** Single centred pin (event / venue location cards). */
export function LocationArt({ label, className }: { label: string; className?: string }) {
  return (
    <MapArt label={label} tone="night" className={className}>
      <span aria-hidden className="absolute left-1/2 top-1/2 size-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-live" />
    </MapArt>
  );
}
