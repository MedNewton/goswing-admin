"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall, isApiError, isMissingRoute } from "@/lib/api/client";

/** Verification writes (routes 235, 236, 237, 239, 240, 241). */

export type VCode =
  | "missing"
  | "locked"
  | "type"
  | "size"
  | "file_rejected"
  | "validation"
  | "outdated"
  | "legal_info_required"
  | "incomplete"
  | "forbidden"
  | "not_found"
  | "error";
export type VFail = { ok: false; code: VCode; message: string; fields?: string[]; missing?: string[]; current?: string | null };
export type VResult = { ok: true } | VFail;

function fail(err: unknown): VFail {
  if (isMissingRoute(err)) return { ok: false, code: "missing", message: "Not available" };
  if (!isApiError(err)) return { ok: false, code: "error", message: err instanceof Error ? err.message : "Failed" };
  const details = (err.details ?? {}) as { fields?: unknown; missing?: unknown; current?: unknown };
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : v && typeof v === "object" ? Object.keys(v) : undefined);
  if (err.code === "verification_locked") return { ok: false, code: "locked", message: err.message };
  if (err.code === "file_rejected") return { ok: false, code: "file_rejected", message: err.message };
  if (err.code === "agreement_version_outdated") return { ok: false, code: "outdated", message: err.message, current: typeof details.current === "string" ? details.current : null };
  if (err.code === "legal_info_required") return { ok: false, code: "legal_info_required", message: err.message };
  if (err.code === "verification_incomplete") return { ok: false, code: "incomplete", message: err.message, missing: list(details.missing) };
  if (err.status === 413) return { ok: false, code: "size", message: err.message };
  if (err.status === 415) return { ok: false, code: "type", message: err.message };
  if (err.status === 403) return { ok: false, code: "forbidden", message: err.message };
  if (err.status === 404) return { ok: false, code: "not_found", message: err.message };
  if (err.status === 400 || err.code === "validation_failed") return { ok: false, code: "validation", message: err.message, fields: list(details.fields) };
  return { ok: false, code: "error", message: err.message };
}

const done = () => {
  revalidatePath("/workspace/verification");
  revalidatePath("/workspace", "layout");
};

const DOC_TYPES = ["registration", "legal_rep_id", "venue_address", "alcohol_licence", "past_events"];
const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** Route 235: one file (PDF/JPG/PNG ≤ 10 MB) or, for past_events, 1..10 https links. */
export async function uploadDocumentAction(form: FormData): Promise<VResult> {
  const rawType = form.get("type");
  const type = typeof rawType === "string" ? rawType : "";
  if (!DOC_TYPES.includes(type)) return { ok: false, code: "validation", message: "Bad type" };
  const rawVenue = form.get("venueId");
  const venueId = typeof rawVenue === "string" ? rawVenue : "";
  const file = form.get("file");
  const linksRaw = form.get("links");
  const body = new FormData();
  body.append("type", type);
  if (venueId && /^[\w-]{1,64}$/.test(venueId)) body.append("venueId", venueId);
  if (file instanceof File && file.size > 0) {
    if (!FILE_TYPES.includes(file.type)) return { ok: false, code: "type", message: "PDF, JPG or PNG" };
    if (file.size > 10 * 1024 * 1024) return { ok: false, code: "size", message: "Max 10 MB" };
    body.append("file", file);
  } else if (type === "past_events" && typeof linksRaw === "string") {
    let links: string[] = [];
    try {
      const parsed = JSON.parse(linksRaw) as unknown;
      links = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string" && /^https:\/\/\S+$/.test(x)).slice(0, 10) : [];
    } catch {
      links = [];
    }
    if (links.length === 0) return { ok: false, code: "validation", message: "Links" };
    body.append("links", new Blob([JSON.stringify(links)], { type: "application/json" }));
  } else return { ok: false, code: "validation", message: "No file" };
  try {
    await adminApiCall("/v1/admin/verification/documents", { method: "POST", body });
  } catch (err) {
    return fail(err);
  }
  done();
  return { ok: true };
}

/** Route 236. */
export async function deleteDocumentAction(id: string): Promise<VResult> {
  if (!/^[\w-]{1,64}$/.test(id)) return { ok: false, code: "not_found", message: "Bad id" };
  try {
    await adminApiCall(`/v1/admin/verification/documents/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (err) {
    return fail(err);
  }
  done();
  return { ok: true };
}

export type LegalInput = {
  legalStatus: "professional" | "individual";
  legalName: string;
  registrationNumber: string;
  line1: string;
  postalCode: string;
  city: string;
  countryCode: string;
  vatNumber: string;
  tin: string;
  dateOfBirth: string;
  certified: boolean;
};

const nul = (v: string) => (v.trim() ? v.trim() : null);

/** Route 237. TIN and date of birth are optional in test mode (§ A.9). */
export async function saveLegalInfoAction(input: LegalInput): Promise<VResult> {
  if (!input.certified) return { ok: false, code: "validation", message: "Certify", fields: ["certified"] };
  const individual = input.legalStatus === "individual";
  const body = {
    legalStatus: individual ? "individual" : "professional",
    legalName: input.legalName.trim().slice(0, 200),
    registrationNumber: nul(input.registrationNumber.replace(/\s+/g, "")),
    legalAddress: { line1: input.line1.trim(), postalCode: input.postalCode.trim(), city: input.city.trim(), countryCode: input.countryCode.trim().toUpperCase().slice(0, 2) },
    vatNumber: nul(input.vatNumber.replace(/\s+/g, "")),
    tin: nul(input.tin.replace(/\s+/g, "")),
    dateOfBirth: individual && /^\d{4}-\d{2}-\d{2}$/.test(input.dateOfBirth) ? input.dateOfBirth : null,
    certified: true,
  };
  try {
    await adminApiCall("/v1/admin/verification/legal-info", { method: "PUT", body });
  } catch (err) {
    return fail(err);
  }
  done();
  return { ok: true };
}

/** Route 239. */
export async function signAgreementAction(input: { version: string; lang: "fr" | "en"; signerName: string; signerTitle: string; accepted: boolean }): Promise<VResult> {
  if (!input.accepted) return { ok: false, code: "validation", message: "Accept", fields: ["accepted"] };
  try {
    await adminApiCall("/v1/admin/verification/agreement/sign", {
      method: "POST",
      body: { version: input.version, lang: input.lang === "en" ? "en" : "fr", signerName: input.signerName.trim().slice(0, 100), signerTitle: input.signerTitle.trim().slice(0, 100), accepted: true },
    });
  } catch (err) {
    return fail(err);
  }
  done();
  return { ok: true };
}

/** Route 240: a 15-minute signed URL for the signed PDF. */
export async function signedPdfAction(version: string | null): Promise<{ ok: true; url: string } | VFail> {
  try {
    const r = await adminApiCall<{ url?: string }>("/v1/admin/verification/agreement/signed-pdf", { query: { version: version ?? undefined } });
    if (!r.url?.startsWith("https://")) return { ok: false, code: "error", message: "No URL" };
    return { ok: true, url: r.url };
  } catch (err) {
    return fail(err);
  }
}

/** Route 241. */
export async function submitVerificationAction(): Promise<VResult> {
  try {
    await adminApiCall("/v1/admin/verification/submit", { method: "POST" });
  } catch (err) {
    return fail(err);
  }
  done();
  return { ok: true };
}
