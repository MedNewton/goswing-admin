import "server-only";

import { cache } from "react";
import { anonApiCall, attempt } from "@/lib/api/client";

type RawConfig = {
  verification?: { reviewBusinessDays?: number | null } | null;
  legal?: {
    partnerAgreement?: { version?: string | null } | null;
    privacy?: { version?: string | null } | null;
  } | null;
};

export type PlatformBits = {
  /** Current Partner agreement / Privacy versions (null when route 229 is not deployed). */
  partnerAgreementVersion: string | null;
  privacyVersion: string | null;
  reviewBusinessDays: number | null;
};

/** Route 229 (platform config), the parts onboarding and verification need. */
export const getPlatformBits = cache(async (): Promise<PlatformBits> => {
  const r = await attempt(() => anonApiCall<RawConfig>("/v1/public/platform-config", { revalidate: 300 }));
  if (r.status !== "ok") return { partnerAgreementVersion: null, privacyVersion: null, reviewBusinessDays: null };
  const d = r.data;
  const days = d.verification?.reviewBusinessDays;
  return {
    partnerAgreementVersion: d.legal?.partnerAgreement?.version ?? null,
    privacyVersion: d.legal?.privacy?.version ?? null,
    reviewBusinessDays: typeof days === "number" && days > 0 ? days : null,
  };
});
