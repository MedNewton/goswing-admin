"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { useToast } from "@/ui/Toast";
import { downloadCsv } from "@/lib/utils/csv";
import { exportStatus, startExport, type ExportKind } from "./exportActions";

/** CSV built from the rows already on screen, used while route 215 is not deployed. */
export type CsvFallback = { filename: string; header: string[]; rows: string[][] };

function esc(v: string) {
  return /[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function downloadRowsAsCsv(f: CsvFallback) {
  const csv = "﻿" + [f.header, ...f.rows].map((r) => r.map(esc).join(",")).join("\n");
  downloadCsv(csv, f.filename);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * "Export CSV": asks the server for the file (routes 215/216) and downloads it
 * when ready. If the export route is not deployed, downloads `fallback`.
 */
export function ExportButton({
  kind,
  filters,
  fallback,
  label,
  format = "csv",
  variant = "secondary",
  size = "md",
  className,
}: {
  kind: ExportKind;
  filters: Record<string, string | null>;
  fallback: CsvFallback | null;
  label?: string;
  format?: "csv" | "json";
  variant?: "secondary" | "ghost";
  size?: "sm" | "md";
  className?: string;
}) {
  const t = useT("wsBookings");
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      const r = await startExport({ kind, format, filters });
      if (!r.ok) {
        if (r.code === "missing" && fallback) {
          if (fallback.rows.length === 0) toast(t("exportEmpty"));
          else downloadRowsAsCsv(fallback);
          return;
        }
        toast(r.code === "missing" ? t("exportUnavailable") : t("exportFailed"), "danger");
        return;
      }
      let state = r.data;
      for (let i = 0; i < 15 && state.status === "pending"; i++) {
        await wait(2000);
        const s = await exportStatus(state.exportId);
        if (!s.ok) break;
        state = s.data;
      }
      if (state.status === "ready" && state.downloadUrl) {
        window.location.assign(state.downloadUrl);
        toast(t("exportReady"), "success");
      } else if (state.status === "failed") toast(t("exportFailed"), "danger");
      else toast(t("exportLater"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant={variant} size={size} className={className} loading={busy} icon={<Download size={16} aria-hidden />} onClick={() => void go()}>
      {label ?? t("exportCsv")}
    </Button>
  );
}
