/** Public legal pages (language-neutral slugs of `/legal/[doc]`). */
export const LEGAL_PARTNER_URL = "/legal/partners";
export const LEGAL_PRIVACY_URL = "/legal/privacy";

/** Pages a post-auth redirect must never point back to (loops). */
const AUTH_PAGES = ["/login", "/signup", "/sso-callback"];

/**
 * Keep `?redirect_url=` only when it stays on this site.
 * Accepts a path ("/invite/abc") or an absolute URL on `origin`; anything else → null.
 */
export function safeRedirect(raw: string | null | undefined, origin?: string): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    if (!origin) return null;
    try {
      const url = new URL(value);
      if (url.origin !== origin) return null;
      value = `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return null;
    }
  }
  // Same-site paths only: "/x", never "//host" or "/\host".
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value.length > 512) return null;
  const path = value.split(/[?#]/)[0] ?? "";
  if (AUTH_PAGES.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  return value;
}

/** First value of a search param. */
export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
