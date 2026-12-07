"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/ui/cn";
import type { GalleryItem } from "./types";

/** Photos card of the venue / organizer page: one big slide, arrows and dots. */
export function PhotoCarousel({ items, manageHref, note }: { items: GalleryItem[]; manageHref: string; note?: string }) {
  const t = useT("wsVenues");
  const [i, setI] = useState(0);
  const n = items.length;
  const cur = items[Math.min(i, Math.max(0, n - 1))];
  return (
    <section className="flex min-w-0 flex-[1_1_420px] flex-col gap-3 rounded-card bg-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-extrabold text-ink">{n > 0 ? t("photosCount", { n: i + 1, total: n }) : t("photos")}</h2>
        <Link href={manageHref} className="shrink-0 text-[13px] font-extrabold">
          {t("manage")}
        </Link>
      </div>
      {cur ? (
        <div className="relative h-[220px] overflow-hidden rounded-[20px] bg-ink sm:h-[300px]">
          {cur.mediaType === "video" ? (
            <video src={cur.url} poster={cur.thumbnailUrl ?? undefined} controls className="size-full object-cover" />
          ) : (
            <img src={cur.url} alt={cur.caption ?? ""} className="size-full object-cover" />
          )}
          {n > 1 ? (
            <>
              <button type="button" aria-label={t("prevPhoto")} onClick={() => setI((i + n - 1) % n)} className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border-none bg-[rgba(20,18,31,0.6)] text-xl text-white">
                ‹
              </button>
              <button type="button" aria-label={t("nextPhoto")} onClick={() => setI((i + 1) % n)} className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border-none bg-[rgba(20,18,31,0.6)] text-xl text-white">
                ›
              </button>
            </>
          ) : null}
        </div>
      ) : (
        <div className="art-stripes flex h-[220px] items-center justify-center rounded-[20px] p-6 text-center sm:h-[300px]">
          <span className="max-w-[320px] text-sm font-bold text-white/90">{t("photosEmpty")}</span>
        </div>
      )}
      {n > 1 ? (
        <span aria-hidden className="flex flex-wrap justify-center gap-1.5">
          {items.map((g, k) => (
            <span key={g.id} className={cn("h-2 rounded-full transition-[width]", k === i ? "w-[22px] bg-brand" : "w-2 bg-line-strong")} />
          ))}
        </span>
      ) : null}
      {note ? <p className="m-0 text-xs text-muted">{note}</p> : null}
    </section>
  );
}
