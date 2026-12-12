/**
 * Site-level settings for the public discovery pages (spec § C.9: store URLs
 * and the web base URL are site config, not Odoo).
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.gooswing.com").replace(/\/+$/, "");

/** Store links. Until they are configured, the badges lead to the Get-the-app page. */
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL ?? "/app";
export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? "/app";

/** Cities offered when route 126 cannot be reached (the design's list). */
export const FALLBACK_CITIES = ["Paris", "Nice", "Lyon", "Lille", "Tanger", "Vence"];
export const DEFAULT_CITY = "Paris";

/** Legal pages linked from the tickets panel (language-neutral slugs, § 22.1). */
export const LEGAL = {
  terms: "/legal/terms",
  sale: "/legal/terms-of-sale",
  refunds: "/legal/refunds",
};

function withQuery(base: string, query?: Record<string, string | number | null | undefined>) {
  const parts = Object.entries(query ?? {})
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `${base}?${parts.join("&")}` : base;
}

/** Universal link that opens the app on an event (§ C.10): `/e/{slug}?t=&q=&o=`, `?action=save`. */
export function eventDeepLink(idOrSlug: string, query?: { t?: string; q?: number; o?: string; action?: string }) {
  return withQuery(`${SITE_URL}/e/${encodeURIComponent(idOrSlug)}`, query);
}

export function venueDeepLink(idOrSlug: string, action?: string) {
  return withQuery(`${SITE_URL}/venues/${encodeURIComponent(idOrSlug)}`, { action });
}

export function organizerDeepLink(idOrSlug: string, action?: string) {
  return withQuery(`${SITE_URL}/organizers/${encodeURIComponent(idOrSlug)}`, { action });
}

export function appDeepLink() {
  return `${SITE_URL}/app`;
}

/** Google Maps directions to a place (no map SDK on the site). */
export function directionsUrl(p: { lat: number | null; lng: number | null; name?: string | null; address?: string | null; city?: string | null }) {
  const dest = p.lat !== null && p.lng !== null ? `${p.lat},${p.lng}` : [p.name, p.address, p.city].filter(Boolean).join(", ");
  return dest ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}` : null;
}
