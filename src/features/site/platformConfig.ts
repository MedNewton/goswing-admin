import "server-only";
import { anonApiCall, attempt } from "@/lib/api/client";

type LegalVersion = { version: string; effectiveAt: string };

/** The parts of route 229 the public pages read. */
export type PlatformConfig = {
  legal?: Partial<Record<"partnerAgreement" | "privacy" | "terms" | "termsOfSale", LegalVersion>>;
  support?: { guestResponseBusinessDays?: number; partnerResponseHours?: number };
};

/** Route 229 (GET /v1/public/platform-config), cached 5 min. Null when not deployed or failing. */
export async function getPlatformConfig(): Promise<PlatformConfig | null> {
  const r = await attempt(() => anonApiCall<PlatformConfig>("/v1/public/platform-config", { revalidate: 300, timeoutMs: 5_000 }));
  return r.status === "ok" ? r.data : null;
}
