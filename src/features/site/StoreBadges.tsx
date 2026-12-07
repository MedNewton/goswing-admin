import { AppleGlyph, PlayGlyph } from "@/site/icons";
import { cn } from "@/ui";
import type { StoreLinks } from "./config";

type Labels = { downloadOn: string; getItOn: string; appStore: string; googlePlay: string; soon: string };

/**
 * App Store / Google Play badges. A store whose URL is not configured shows
 * "Coming soon" instead of a dead link.
 */
export function StoreBadges({ links, labels, tone = "light", className }: { links: StoreLinks; labels: Labels; tone?: "light" | "dark"; className?: string }) {
  const badge = cn(
    "flex h-[54px] min-w-[170px] items-center gap-2.5 rounded-[14px] px-5 no-underline",
    tone === "light" ? "bg-white text-ink hover:bg-bg hover:text-ink" : "bg-ink text-white hover:bg-ink-2 hover:text-white",
  );
  const items = [
    { href: links.appStore, top: labels.downloadOn, name: labels.appStore, glyph: <AppleGlyph size={24} /> },
    { href: links.playStore, top: labels.getItOn, name: labels.googlePlay, glyph: <PlayGlyph size={20} /> },
  ];
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {items.map((s) =>
        s.href ? (
          <a key={s.name} href={s.href} target="_blank" rel="noreferrer" className={badge}>
            {s.glyph}
            <span className="flex flex-col leading-[1.1]">
              <span className="text-[11px]">{s.top}</span>
              <span className="text-lg font-extrabold">{s.name}</span>
            </span>
          </a>
        ) : (
          <span key={s.name} className={cn(badge, "cursor-default opacity-80")} aria-disabled="true">
            {s.glyph}
            <span className="flex flex-col leading-[1.1]">
              <span className="text-[11px]">{labels.soon}</span>
              <span className="text-lg font-extrabold">{s.name}</span>
            </span>
          </span>
        ),
      )}
    </div>
  );
}
