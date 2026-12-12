/** Verification shapes (spec § E), normalized for the page. Plain JSON: passed to the client view. */

export type VStatus = "needed" | "review" | "verified" | "rejected";
export type DocType = "registration" | "legal_rep_id" | "venue_address" | "alcohol_licence" | "past_events";
export type DocState = "missing" | "uploaded" | "approved" | "rejected";

export type VDocument = {
  id: string | null;
  type: DocType;
  requirement: "required" | "if_applicable" | "optional";
  venueId: string | null;
  venueName: string | null;
  state: DocState;
  fileName: string | null;
  links: string[];
  rejectionReason: string | null;
};

export type LegalInfo = {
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
  certifiedAt: string | null;
  certifiedBy: string | null;
};

export type Signature = { version: string; signerName: string; signerTitle: string; signedAt: string | null; signedPdfAvailable: boolean };

export type Verification = {
  status: VStatus;
  submittedAt: string | null;
  verifiedAt: string | null;
  message: string | null;
  canSubmit: boolean;
  missing: string[];
  locked: boolean;
  documents: VDocument[];
  legalInfo: LegalInfo | null;
  agreement: { currentVersion: string | null; effectiveAt: string | null; signedVersion: string | null; mustAccept: boolean; signature: Signature | null };
};

export type AgreementMeta = { version: string; effectiveAt: string | null; sectionCount: number | null; readingMinutes: number | null; pdfUrl: string | null };
