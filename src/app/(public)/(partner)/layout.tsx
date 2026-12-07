import { SiteHeader } from "@/site/Header";

/**
 * Partner marketing pages (for venues, for organizers, create an event, talk
 * to sales): partner header. The parent layout hides its default header on
 * these paths (`PARTNER_PATHS` in src/site/routes.ts).
 */
export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader mode="partner" />
      {children}
    </>
  );
}
