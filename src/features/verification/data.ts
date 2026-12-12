import "server-only";

import { adminApiCall, anonApiCall, attempt, type Attempt } from "@/lib/api/client";
import type { AgreementMeta, DocState, DocType, LegalInfo, VDocument, VStatus, Verification } from "./types";

const STATUSES: VStatus[] = ["needed", "review", "verified", "rejected"];
const TYPES: DocType[] = ["registration", "legal_rep_id", "venue_address", "alcohol_licence", "past_events"];
const STATES: DocState[] = ["missing", "uploaded", "approved", "rejected"];

type RawDoc = Partial<{
  id: string | null;
  type: string;
  requirement: string;
  venueId: string | null;
  venueName: string | null;
  state: string;
  file: { fileName?: string | null } | null;
  links: unknown;
  rejectionReason: string | null;
}>;

type RawLegal = Partial<{
  legalStatus: string;
  legalName: string | null;
  registrationNumber: string | null;
  legalAddress: { line1?: string | null; postalCode?: string | null; city?: string | null; countryCode?: string | null } | null;
  vatNumber: string | null;
  tin: string | null;
  dateOfBirth: string | null;
  certifiedAt: string | null;
  certifiedBy: { displayName?: string | null } | null;
}>;

type Raw = Partial<{
  status: string;
  submittedAt: string | null;
  verifiedAt: string | null;
  message: string | null;
  canSubmit: boolean;
  missing: unknown;
  locked: boolean;
  documents: RawDoc[];
  legalInfo: RawLegal | null;
  agreement: Partial<{
    currentVersion: string | null;
    effectiveAt: string | null;
    signedVersion: string | null;
    mustAccept: boolean;
    signature: Partial<{ version: string; signerName: string; signerTitle: string; signedAt: string; signedPdfAvailable: boolean }> | null;
  }> | null;
}>;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function normalizeDoc(d: RawDoc): VDocument | null {
  if (!TYPES.includes(d.type as DocType)) return null;
  const req = d.requirement === "if_applicable" || d.requirement === "optional" ? d.requirement : "required";
  return {
    id: d.id ?? null,
    type: d.type as DocType,
    requirement: req,
    venueId: d.venueId ?? null,
    venueName: d.venueName ?? null,
    state: STATES.includes(d.state as DocState) ? (d.state as DocState) : "missing",
    fileName: d.file?.fileName ?? null,
    links: strs(d.links),
    rejectionReason: d.rejectionReason ?? null,
  };
}

function normalizeLegal(l: RawLegal | null | undefined): LegalInfo | null {
  if (!l) return null;
  return {
    legalStatus: l.legalStatus === "individual" ? "individual" : "professional",
    legalName: str(l.legalName),
    registrationNumber: str(l.registrationNumber),
    line1: str(l.legalAddress?.line1),
    postalCode: str(l.legalAddress?.postalCode),
    city: str(l.legalAddress?.city),
    countryCode: str(l.legalAddress?.countryCode) || "FR",
    vatNumber: str(l.vatNumber),
    tin: str(l.tin),
    dateOfBirth: str(l.dateOfBirth).slice(0, 10),
    certifiedAt: l.certifiedAt ?? null,
    certifiedBy: l.certifiedBy?.displayName ?? null,
  };
}

/** Route 234. */
export async function loadVerification(): Promise<Attempt<Verification>> {
  const r = await attempt(() => adminApiCall<Raw>("/v1/admin/verification"));
  if (r.status !== "ok") return r;
  const d = r.data;
  const sig = d.agreement?.signature;
  return {
    status: "ok",
    data: {
      status: STATUSES.includes(d.status as VStatus) ? (d.status as VStatus) : "needed",
      submittedAt: d.submittedAt ?? null,
      verifiedAt: d.verifiedAt ?? null,
      message: d.message ?? null,
      canSubmit: !!d.canSubmit,
      missing: strs(d.missing),
      locked: !!d.locked,
      documents: (d.documents ?? []).map(normalizeDoc).filter((x): x is VDocument => !!x),
      legalInfo: normalizeLegal(d.legalInfo),
      agreement: {
        currentVersion: d.agreement?.currentVersion ?? null,
        effectiveAt: d.agreement?.effectiveAt ?? null,
        signedVersion: d.agreement?.signedVersion ?? null,
        mustAccept: !!d.agreement?.mustAccept,
        signature: sig
          ? { version: str(sig.version), signerName: str(sig.signerName), signerTitle: str(sig.signerTitle), signedAt: sig.signedAt ?? null, signedPdfAvailable: !!sig.signedPdfAvailable }
          : null,
      },
    },
  };
}

/**
 * Route 238: current agreement version + PDF. Access is "`X-Api-Key` or any JWT" (the live
 * server answers 401 without either), so: the website key when this server has one, else
 * the signed-in user's token (this page is always signed in).
 */
export async function loadAgreementMeta(lang: "fr" | "en"): Promise<AgreementMeta | null> {
  type R = Partial<{ version: string; effectiveAt: string | null; sectionCount: number; readingMinutes: number; pdfUrl: string | null }>;
  const path = "/v1/public/legal/partner-agreement";
  let r = process.env.GOOSWING_API_KEY ? await attempt(() => anonApiCall<R>(path, { query: { lang }, revalidate: 300 })) : null;
  if (r?.status !== "ok") r = await attempt(() => adminApiCall<R>(path, { query: { lang } }));
  if (r.status !== "ok" || !r.data.version) return null;
  const pdf = r.data.pdfUrl?.startsWith("https://") ? r.data.pdfUrl : null;
  return {
    version: r.data.version,
    effectiveAt: r.data.effectiveAt ?? null,
    sectionCount: typeof r.data.sectionCount === "number" ? r.data.sectionCount : null,
    readingMinutes: typeof r.data.readingMinutes === "number" ? r.data.readingMinutes : null,
    pdfUrl: pdf,
  };
}
