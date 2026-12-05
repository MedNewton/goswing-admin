"use client";

import Image from "next/image";
import Link from "next/link";
import { toString as renderQr } from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { ExternalLinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { getVenueCodeAction, rotateVenueCodeAction } from "@/lib/actions/eventMusic";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { getClientLocale, translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils/format";
import type { VenueCode } from "@/types";

function useQrDataUrl(value: string | null): string | null {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!value) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    renderQr(value, { type: "svg", margin: 1, errorCorrectionLevel: "M" })
      .then((svg) => {
        if (!cancelled) setDataUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);
  return dataUrl;
}

/** Display period for re-reading route 180 on the full-screen page. */
const DISPLAY_REFRESH_MS = 60_000;

/**
 * Venue code (routes 180–181): the QR the venue shows so walk-ins can unlock
 * live voting (§ J.4). `display` is the full-screen variant: it re-reads the
 * code every minute and right after `rotatesAt`, so it never shows a stale one.
 */
export function VenueCodePanel({
  eventId,
  initial,
  initialError,
  variant = "card",
  canRotate = true,
}: {
  eventId: string;
  initial: VenueCode | null;
  initialError?: string | null;
  variant?: "card" | "display";
  canRotate?: boolean;
}) {
  const [locale, setLocale] = useState<Locale>("fr");
  useEffect(() => { setLocale(getClientLocale()); }, []);

  const [code, setCode] = useState<VenueCode | null>(initial);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [rotating, setRotating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const qr = useQrDataUrl(code?.venueCode ?? null);

  const reload = useCallback(async () => {
    const res = await getVenueCodeAction(eventId);
    if (res.success) {
      setCode(res.venueCode);
      setError(null);
    } else {
      setError(actionErrorMessage(locale, res));
    }
  }, [eventId, locale]);

  // Re-read just after the scheduled rotation.
  useEffect(() => {
    if (!code?.rotatesAt) return;
    const delay = new Date(code.rotatesAt).getTime() - Date.now() + 5_000;
    if (delay <= 0 || delay > 2 ** 31 - 1) return;
    const timer = setTimeout(() => void reload(), delay);
    return () => clearTimeout(timer);
  }, [code?.rotatesAt, reload]);

  // The display screen also polls, to pick up a manual rotation elsewhere.
  useEffect(() => {
    if (variant !== "display") return;
    const timer = setInterval(() => void reload(), DISPLAY_REFRESH_MS);
    return () => clearInterval(timer);
  }, [variant, reload]);

  const rotate = () => {
    setConfirming(false);
    setRotating(true);
    void rotateVenueCodeAction(eventId).then((res) => {
      setRotating(false);
      if (res.success) {
        setCode(res.venueCode);
        setError(null);
      } else {
        setError(actionErrorMessage(locale, res));
      }
    });
  };

  if (variant === "display") {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-gray-500">
          {translate(locale, "venueCode.displayEyebrow")}
        </p>
        <h1 className="max-w-2xl text-3xl font-semibold text-gray-950 sm:text-4xl">
          {translate(locale, "venueCode.displayTitle")}
        </h1>
        {qr ? (
          <Image
            src={qr}
            alt={translate(locale, "venueCode.qrAlt")}
            width={420}
            height={420}
            className="h-[min(70vw,420px)] w-[min(70vw,420px)] rounded-3xl border border-gray-200 bg-white p-4 shadow-xl"
            unoptimized
          />
        ) : (
          <p className="text-gray-500">{error ?? translate(locale, "venueCode.none")}</p>
        )}
        {code && (
          <p className="font-mono text-sm text-gray-400">{code.venueCode}</p>
        )}
        {error && code && <p className="text-sm text-amber-700">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {code && qr ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-4">
          <Image
            src={qr}
            alt={translate(locale, "venueCode.qrAlt")}
            width={200}
            height={200}
            className="h-48 w-48 rounded-xl bg-white p-2"
            unoptimized
          />
          <p className="break-all text-center font-mono text-xs text-gray-500">{code.venueCode}</p>
          {code.rotatesAt && (
            <p className="text-xs text-gray-500">
              {translate(locale, "venueCode.rotatesAt")} {formatDateTime(code.rotatesAt)}
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
          {translate(locale, "venueCode.none")}
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <Link href={`/events/${eventId}/venue-code`} target="_blank" rel="noopener noreferrer">
          <Button variant="outline" size="sm" type="button">
            <ExternalLinkIcon className="h-4 w-4" />
            {translate(locale, "venueCode.openDisplay")}
          </Button>
        </Link>
        {canRotate &&
          (confirming ? (
            <>
              <Button size="sm" type="button" onClick={rotate} disabled={rotating}>
                {translate(locale, "venueCode.confirmRotate")}
              </Button>
              <Button variant="ghost" size="sm" type="button" onClick={() => setConfirming(false)}>
                {translate(locale, "common.cancel")}
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" type="button" onClick={() => setConfirming(true)} disabled={rotating}>
              {rotating ? translate(locale, "venueCode.rotating") : translate(locale, "venueCode.rotate")}
            </Button>
          ))}
      </div>
      {confirming && <p className="text-xs text-gray-500">{translate(locale, "venueCode.rotateWarning")}</p>}
    </div>
  );
}
