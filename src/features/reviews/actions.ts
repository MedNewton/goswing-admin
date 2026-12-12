"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall } from "@/lib/api/client";
import { fail, invalid, ok, type Result } from "@/features/venues/result";
import { obj, str } from "@/features/venues/read";
import { REPORT_REASONS, type ReportReason, type ReviewTarget } from "./types";

const ID = /^[\w-]{1,64}$/;

/** Reply routes per review target: 104/105 (event), 107 (venue), 332/333 (organizer). */
function replyPath(id: string, target: ReviewTarget) {
  const e = encodeURIComponent(id);
  if (target === "venue") return `/v1/admin/venue-reviews/${e}/reply`;
  if (target === "organizer") return `/v1/admin/organizer-reviews/${e}/reply`;
  return `/v1/admin/reviews/${e}/reply`;
}

const TARGETS: ReviewTarget[] = ["event", "venue", "organizer"];

export async function saveReply(id: string, target: ReviewTarget, text: string): Promise<Result> {
  const reply = text.trim();
  if (!ID.test(id) || !TARGETS.includes(target) || !reply || reply.length > 2000) return invalid();
  try {
    await adminApiCall(replyPath(id, target), { method: "PUT", body: { reply } });
    revalidatePath("/workspace/reviews");
    return ok();
  } catch (e) {
    return fail(e);
  }
}

export async function deleteReply(id: string, target: ReviewTarget): Promise<Result> {
  if (!ID.test(id) || !TARGETS.includes(target)) return invalid();
  try {
    await adminApiCall(replyPath(id, target), { method: "DELETE" });
    revalidatePath("/workspace/reviews");
    return ok();
  } catch (e) {
    return fail(e);
  }
}

/** Route 334 (new). */
export async function reportReview(id: string, target: ReviewTarget, reason: ReportReason, details: string): Promise<Result> {
  const d = details.trim();
  if (!ID.test(id) || !TARGETS.includes(target) || !REPORT_REASONS.includes(reason) || d.length > 1000 || (reason === "other" && !d)) return invalid();
  try {
    await adminApiCall(`/v1/admin/reviews/${encodeURIComponent(id)}/report`, { method: "POST", body: { targetType: target, reason, details: d || null } });
    revalidatePath("/workspace/reviews");
    return ok();
  } catch (e) {
    return fail(e);
  }
}

/** Route 215, kind `reviews`. */
export async function startReviewsExport(format: "csv" | "xlsx", filters: { source?: string; eventId?: string }): Promise<Result<{ exportId: string }>> {
  if (format !== "csv" && format !== "xlsx") return invalid();
  const f: Record<string, string> = { targetType: "all" };
  if (filters.source && /^(gooswing|google|tripadvisor)$/.test(filters.source)) f.source = filters.source;
  if (filters.eventId && ID.test(filters.eventId)) f.eventId = filters.eventId;
  try {
    const res = obj(await adminApiCall<unknown>("/v1/admin/exports", { method: "POST", body: { kind: "reviews", format, filters: f } }));
    const exportId = str(res.exportId);
    return exportId ? ok({ exportId }) : { ok: false, code: "export_failed", message: "" };
  } catch (e) {
    return fail(e);
  }
}

/** Route 216: status and, once ready, the signed download link. */
export async function getExportStatus(exportId: string): Promise<Result<{ status: string; downloadUrl: string | null }>> {
  if (!/^[\w-]{1,80}$/.test(exportId)) return invalid();
  try {
    const res = obj(await adminApiCall<unknown>(`/v1/admin/exports/${encodeURIComponent(exportId)}`));
    return ok({ status: str(res.status) ?? "pending", downloadUrl: str(res.downloadUrl) });
  } catch (e) {
    return fail(e);
  }
}
