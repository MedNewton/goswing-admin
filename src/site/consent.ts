/**
 * Cookie consent, stored in the `gs_consent` cookie (6 months), as named in
 * the cookie policy. Shape: { necessary, analytics, marketing, at, id, v }.
 * Read on the server (so the banner renders without a flash) and in the browser.
 */

export const CONSENT_COOKIE = "gs_consent";
export const CONSENT_POLICY_VERSION = "1.0";
export const CONSENT_MAX_AGE_S = 60 * 60 * 24 * 182; // ~6 months

export type Consent = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  /** ISO date of the choice. */
  at: string;
  /** Random id kept with the choice (proof-of-consent log, route 228). */
  id: string;
  /** Cookie policy version the visitor answered. */
  v: string;
};

/** Parses the cookie value; null when absent, invalid, expired or for an old policy. */
export function parseConsent(raw: string | undefined | null, now = Date.now()): Consent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as Partial<Consent> | null;
    if (!value || typeof value !== "object") return null;
    const at = typeof value.at === "string" ? Date.parse(value.at) : NaN;
    if (Number.isNaN(at) || now - at > CONSENT_MAX_AGE_S * 1000) return null;
    if (value.v !== CONSENT_POLICY_VERSION) return null;
    return {
      necessary: true,
      analytics: value.analytics === true,
      marketing: value.marketing === true,
      at: new Date(at).toISOString(),
      id: typeof value.id === "string" && /^[\w-]{8,64}$/.test(value.id) ? value.id : "unknown",
      v: CONSENT_POLICY_VERSION,
    };
  } catch {
    return null;
  }
}

export function serializeConsent(c: Consent): string {
  return encodeURIComponent(JSON.stringify(c));
}

/** Browser: store the choice in the cookie. */
export function writeConsentCookie(c: Consent) {
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? ";secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${serializeConsent(c)};path=/;max-age=${CONSENT_MAX_AGE_S};samesite=lax${secure}`;
}

/** Browser: read the current choice. */
export function readConsentCookie(): Consent | null {
  if (typeof document === "undefined") return null;
  const entry = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
  return parseConsent(entry?.slice(CONSENT_COOKIE.length + 1));
}

/** Event name the footer "Cookie settings" link dispatches to re-open the banner. */
export const OPEN_COOKIE_SETTINGS_EVENT = "gs:cookie-settings";
