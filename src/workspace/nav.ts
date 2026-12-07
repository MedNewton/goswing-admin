import type { PartnerType } from "./context";

/** Sidebar items (design WS_SIDE / renderVals). Labels are keys of the `ws` namespace. */
export type NavKey =
  | "home" | "events" | "venues" | "page" | "partners" | "bookings" | "door" | "guests" | "reviews"
  | "music" | "finance" | "analytics" | "marketing" | "team" | "help" | "settings";

export type NavItem = {
  key: NavKey;
  label:
    | "navHome" | "navEvents" | "navVenues" | "navPage" | "navPartners" | "navBookings" | "navDoor" | "navGuests"
    | "navReviews" | "navMusic" | "navFinance" | "navAnalytics" | "navMarketing" | "navTeam" | "navHelp" | "navSettings";
  href: string;
  /** Only for this partner type. */
  only?: PartnerType;
  /** Locked (🔒) while the partner is not verified (design LOCKED list). */
  lockedWhenPending?: boolean;
};

export const MAIN_NAV: NavItem[] = [
  { key: "home", label: "navHome", href: "/workspace" },
  { key: "events", label: "navEvents", href: "/workspace/events" },
  { key: "venues", label: "navVenues", href: "/workspace/venues", only: "venue" },
  { key: "page", label: "navPage", href: "/workspace/page", only: "organizer" },
  { key: "partners", label: "navPartners", href: "/workspace/partners", only: "organizer" },
  { key: "bookings", label: "navBookings", href: "/workspace/bookings", lockedWhenPending: true },
  { key: "door", label: "navDoor", href: "/workspace/door", lockedWhenPending: true },
  { key: "guests", label: "navGuests", href: "/workspace/guests", lockedWhenPending: true },
  { key: "reviews", label: "navReviews", href: "/workspace/reviews", lockedWhenPending: true },
  { key: "music", label: "navMusic", href: "/workspace/music", lockedWhenPending: true },
  { key: "finance", label: "navFinance", href: "/workspace/finance" },
  { key: "analytics", label: "navAnalytics", href: "/workspace/analytics", lockedWhenPending: true },
  { key: "marketing", label: "navMarketing", href: "/workspace/marketing", lockedWhenPending: true },
];

export const BOTTOM_NAV: NavItem[] = [
  { key: "team", label: "navTeam", href: "/workspace/team" },
  { key: "help", label: "navHelp", href: "/workspace/help" },
  { key: "settings", label: "navSettings", href: "/workspace/settings" },
];

/** Which sidebar item a path belongs to (verification highlights Settings). */
export function activeNav(pathname: string): NavKey {
  const seg = pathname.replace(/^\/workspace\/?/, "").split("/")[0] ?? "";
  if (seg === "" ) return "home";
  if (seg === "verification") return "settings";
  const all = [...MAIN_NAV, ...BOTTOM_NAV];
  return all.find((i) => i.href === `/workspace/${seg}`)?.key ?? "home";
}

export function navFor(partnerType: PartnerType) {
  return MAIN_NAV.filter((i) => !i.only || i.only === partnerType);
}
