"use client";
/* eslint-disable @next/next/no-img-element */

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { cn } from "@/ui";

/** Real, scannable QR code of `value`, drawn in the browser. */
export function QrCode({ value, label, size = 160, className }: { value: string; label: string; size?: number; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { margin: 0, width: size * 2, color: { dark: "#14121F", light: "#FFFFFF" }, errorCorrectionLevel: "M" })
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(null));
    return () => {
      alive = false;
    };
  }, [value, size]);
  return (
    <div className={cn("flex shrink-0 items-center justify-center rounded-panel bg-white p-3", className)} style={{ width: size + 24, height: size + 24 }}>
      {src ? <img src={src} alt={label} width={size} height={size} className="block" /> : <span aria-hidden className="size-full animate-pulse rounded-field bg-surface-2" />}
    </div>
  );
}
