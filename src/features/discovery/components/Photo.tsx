"use client";
/* eslint-disable @next/next/no-img-element */

import { useState, type ReactNode } from "react";
import { cn } from "@/ui";

/** The design's striped artwork (photo.html), used under every image and when there is none. */
const ART = [
  "art-stripes",
  "art-stripes-wine",
  "bg-[repeating-linear-gradient(135deg,#5A2A12_0_12px,#6E3618_12px_24px)]",
  "bg-[repeating-linear-gradient(135deg,#1F3A33_0_12px,#284A41_12px_24px)]",
  "bg-[repeating-linear-gradient(135deg,#1E2350_0_12px,#282E66_12px_24px)]",
  "bg-[repeating-linear-gradient(135deg,#3A2A1A_0_12px,#4A3622_12px_24px)]",
];

export function artClass(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ART[h % ART.length]!;
}

/**
 * Lazy image over striped artwork. Falls back to the artwork when there is no
 * image or it fails to load. Overlays (badges) go in `children`.
 */
export function Photo({ src, alt = "", seed, className, children, priority = false, imgClassName }: { src: string | null | undefined; alt?: string; seed: string; className?: string; children?: ReactNode; priority?: boolean; imgClassName?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={cn("relative block overflow-hidden", artClass(seed), className)}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          onError={() => setFailed(true)}
          className={cn("absolute inset-0 size-full object-cover", imgClassName)}
        />
      ) : null}
      {children}
    </span>
  );
}
