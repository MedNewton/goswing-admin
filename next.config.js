/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** Old admin and discover URLs → their place in the new site (bookmarks, emails, old links). */
/** @type {Array<[string, string]>} */
const LEGACY_REDIRECTS = [
  ["/overview", "/workspace"],
  ["/orders", "/workspace/bookings"],
  ["/orders/:id", "/workspace/bookings/:id"],
  ["/attendees", "/workspace/door"],
  ["/analytics", "/workspace/analytics"],
  ["/finance", "/workspace/finance"],
  ["/finance/transactions", "/workspace/finance"],
  ["/finance/payment-methods", "/workspace/finance/methods"],
  ["/marketing", "/workspace/marketing"],
  ["/music", "/workspace/music"],
  ["/reviews", "/workspace/reviews"],
  ["/settings", "/workspace/settings"],
  ["/team", "/workspace/team"],
  ["/events/create", "/workspace/events/new"],
  ["/events/:id/edit", "/workspace/events/:id/edit"],
  ["/events/:id/guest", "/events/:id"],
  ["/venues/create", "/workspace/venues"],
  ["/venues/:id/edit", "/workspace/venues/:id/edit"],
  ["/venues/:id/guest", "/venues/:id"],
  ["/discover", "/"],
  ["/discover/events", "/events"],
  ["/discover/events/:id", "/events/:id"],
  ["/discover/venues", "/venues"],
  ["/discover/venues/:id", "/venues/:id"],
  ["/discover/categories/events", "/events"],
  ["/discover/categories/venues", "/venues"],
  ["/discover/cities", "/events"],
  ["/discover/cities/:city", "/events?city=:city"],
  ["/accept-invite/:path*", "/onboarding/invitations"],
  ["/invite-pending", "/onboarding/invitations"],
  ["/login/:path+", "/login"],
];

/** @type {import("next").NextConfig} */
const config = {
  // Self-contained server in .next/standalone (for the OVH VPS; Vercel ignores it).
  output: "standalone",
  images: {
    unoptimized: true,
  },
  async redirects() {
    return LEGACY_REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};

export default config;
