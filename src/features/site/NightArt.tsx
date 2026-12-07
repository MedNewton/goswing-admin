import { cn } from "@/ui";

/**
 * Decorative "night out" art: the design's striped placeholder with a few
 * light dots and an equalizer, in CSS only (no image to load).
 */
export function NightArt({ className, label, tone = "violet" }: { className?: string; label: string; tone?: "violet" | "wine" }) {
  const bars = [38, 64, 46, 82, 58, 72, 40, 90, 54, 68, 44, 76];
  return (
    <div role="img" aria-label={label} className={cn("relative overflow-hidden rounded-card", tone === "violet" ? "art-stripes" : "art-stripes-wine", className)}>
      <span className="absolute left-[12%] top-[18%] size-24 rounded-full bg-brand/50 blur-2xl" />
      <span className="absolute right-[14%] top-[30%] size-28 rounded-full bg-live/40 blur-2xl" />
      <span className="absolute left-[40%] top-[12%] size-2 rounded-full bg-white/80" />
      <span className="absolute left-[70%] top-[20%] size-1.5 rounded-full bg-white/70" />
      <span className="absolute left-[22%] top-[44%] size-1.5 rounded-full bg-white/60" />
      <div className="absolute inset-x-6 bottom-6 flex h-[38%] items-end gap-1.5 sm:gap-2">
        {bars.map((h, i) => (
          <span key={i} className="flex-1 rounded-t-md bg-white/25" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}
