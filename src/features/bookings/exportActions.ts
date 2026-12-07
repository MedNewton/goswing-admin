"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { adminApiCall } from "@/lib/api/client";
import { run } from "./server";
import type { ActionResult } from "./types";

/** Export kinds used by the bookings, door, guests and analytics screens (§ A.5). */
const kindSchema = z.enum(["bookings", "door_guests", "guests", "guest_data", "analytics_report"]);
export type ExportKind = z.infer<typeof kindSchema>;

const startSchema = z.object({
  kind: kindSchema,
  format: z.enum(["csv", "xlsx", "pdf", "json"]),
  filters: z.record(z.union([z.string().max(200), z.null()])),
  columns: z.array(z.string().max(60)).max(30).optional(),
});

export type ExportState = { exportId: string; status: "pending" | "ready" | "failed"; downloadUrl: string | null; rowCount: number | null };

/** Route 215: ask the server to build an export file. */
export async function startExport(input: z.input<typeof startSchema>): Promise<ActionResult<ExportState>> {
  const p = startSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "validation_failed", message: "" };
  const filters = Object.fromEntries(Object.entries(p.data.filters).filter(([, v]) => v !== null && v !== ""));
  const r = await run(() =>
    adminApiCall<{ exportId: string; status?: string }>("/v1/admin/exports", {
      method: "POST",
      body: { kind: p.data.kind, format: p.data.format, filters, ...(p.data.columns ? { columns: p.data.columns } : {}) },
      headers: { "Idempotency-Key": randomUUID() },
    }),
  );
  if (!r.ok) return r;
  return { ok: true, data: { exportId: r.data.exportId, status: r.data.status === "ready" ? "ready" : r.data.status === "failed" ? "failed" : "pending", downloadUrl: null, rowCount: null } };
}

/** Route 216: status of an export, with a signed download link once ready. */
export async function exportStatus(exportId: string): Promise<ActionResult<ExportState>> {
  if (!/^[\w-]{1,80}$/.test(exportId)) return { ok: false, code: "validation_failed", message: "" };
  const r = await run(() => adminApiCall<{ exportId: string; status?: string; downloadUrl?: string | null; rowCount?: number | null }>(`/v1/admin/exports/${exportId}`));
  if (!r.ok) return r;
  const url = typeof r.data.downloadUrl === "string" && r.data.downloadUrl.startsWith("https://") ? r.data.downloadUrl : null;
  return {
    ok: true,
    data: { exportId, status: r.data.status === "ready" ? "ready" : r.data.status === "failed" ? "failed" : "pending", downloadUrl: url, rowCount: r.data.rowCount ?? null },
  };
}
