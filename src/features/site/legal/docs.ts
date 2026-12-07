import "server-only";
import { LEGAL_DOCS } from "./texts";
import type { LegalDoc } from "./types";

/**
 * Legal documents, by language-neutral slug (design defect § 22.1: the old
 * French slugs switched English visitors to French).
 *
 * /legal/legal-notice · terms · terms-of-sale · refunds · partner-terms ·
 * privacy · cookies · how-it-works · community · report · safety · delete-account
 *
 * The design's French and English slugs (cgu, confidentialite, partners…)
 * and a few common aliases redirect to the canonical slug.
 */
export const LEGAL_SLUGS = LEGAL_DOCS.map((d) => d.slug);

const EXTRA_ALIASES: Record<string, string> = {
  legal: "legal-notice",
  "terms-of-use": "terms",
  tos: "terms",
  partner: "partner-terms",
  "partner-agreement": "partner-terms",
  guidelines: "community",
  "community-guidelines": "community",
  "report-content": "report",
  "safety-center": "safety",
  "cookie-policy": "cookies",
  "privacy-policy": "privacy",
};

export function findLegalDoc(slug: string): { doc: LegalDoc; canonical: boolean } | null {
  const s = slug.toLowerCase();
  const exact = LEGAL_DOCS.find((d) => d.slug === s);
  if (exact) return { doc: exact, canonical: true };
  const alias = LEGAL_DOCS.find((d) => d.frSlug === s || d.enSlug === s) ?? LEGAL_DOCS.find((d) => d.slug === EXTRA_ALIASES[s]);
  return alias ? { doc: alias, canonical: false } : null;
}

export function allLegalDocs(): LegalDoc[] {
  return LEGAL_DOCS;
}

/** Platform-config key (route 229 `legal.*`) holding the version of a document, if any. */
export const LEGAL_CONFIG_KEY: Partial<Record<string, "partnerAgreement" | "privacy" | "terms" | "termsOfSale">> = {
  "partner-terms": "partnerAgreement",
  privacy: "privacy",
  terms: "terms",
  "terms-of-sale": "termsOfSale",
};
