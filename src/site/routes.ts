/**
 * Pages of the `(public)/(partner)` route group. Their layout renders the
 * partner header, so the default header hides itself on these paths.
 * Keep in sync with the folders in `src/app/(public)/(partner)/`.
 */
export const PARTNER_PATHS = ["/for-venues", "/for-organizers", "/create-event", "/talk-to-sales"] as const;

export function isUnder(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function isPartnerPath(pathname: string) {
  return PARTNER_PATHS.some((p) => isUnder(pathname, p));
}

export type HeaderTab = "" | "explore" | "partner" | "create" | "sales";

/** Which header item is active on a path. */
export function activeTab(pathname: string): HeaderTab {
  if (isUnder(pathname, "/events") || isUnder(pathname, "/venues") || isUnder(pathname, "/organizers")) return "explore";
  if (isUnder(pathname, "/for-venues") || isUnder(pathname, "/for-organizers")) return "partner";
  if (isUnder(pathname, "/create-event")) return "create";
  if (isUnder(pathname, "/talk-to-sales")) return "sales";
  return "";
}
