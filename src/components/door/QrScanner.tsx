"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";

// The browser's built-in BarcodeDetector (Chrome / Edge / Android, Safari 17+
// behind support checks). Not in TypeScript's DOM lib yet, so typed here.
type DetectedBarcode = { rawValue: string };
type BarcodeDetectorInstance = { detect(source: HTMLVideoElement): Promise<DetectedBarcode[]> };
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorInstance;

function getBarcodeDetector(): BarcodeDetectorCtor | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector ?? null;
}

/** True when camera scanning can work in this browser (no extra library). */
export function isCameraScanSupported(): boolean {
  return (
    getBarcodeDetector() !== null &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

const SCAN_INTERVAL_MS = 250;
const REPEAT_COOLDOWN_MS = 3_000;

/**
 * Camera QR scanner for the door. Keeps scanning; the same value is not
 * reported again for a few seconds so one ticket is not scanned twice.
 */
export function QrScanner({
  locale,
  paused,
  onDetect,
  onClose,
}: {
  locale: Locale;
  paused: boolean;
  onDetect: (value: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const pausedRef = useRef(paused);
  const onDetectRef = useRef(onDetect);
  useEffect(() => {
    pausedRef.current = paused;
    onDetectRef.current = onDetect;
  }, [paused, onDetect]);

  useEffect(() => {
    const Detector = getBarcodeDetector();
    if (!Detector) {
      setError(translate(locale, "door.cameraUnsupported"));
      return;
    }
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let last: { value: string; at: number } | null = null;
    const detector = new Detector({ formats: ["qr_code"] });

    const tick = async () => {
      if (stopped) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && !pausedRef.current) {
        try {
          const codes = await detector.detect(video);
          const value = codes[0]?.rawValue;
          const now = Date.now();
          if (value && (last?.value !== value || now - last.at > REPEAT_COOLDOWN_MS)) {
            last = { value, at: now };
            onDetectRef.current(value);
          }
        } catch {
          // A frame that cannot be read: try the next one.
        }
      }
      timer = setTimeout(() => void tick(), SCAN_INTERVAL_MS);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then(async (s) => {
        if (stopped) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play().catch(() => undefined);
        }
        void tick();
      })
      .catch(() => setError(translate(locale, "door.cameraDenied")));

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [locale]);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-black">
        <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-48 w-48 rounded-2xl border-4 border-white/70" />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button variant="outline" size="sm" type="button" onClick={onClose}>
        {translate(locale, "door.stopCamera")}
      </Button>
    </div>
  );
}
