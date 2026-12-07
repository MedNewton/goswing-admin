import { SiteFooter } from "@/site/Footer";
import { SiteHeader } from "@/site/Header";
import { CookieBanner } from "@/site/CookieBanner";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
      <CookieBanner />
    </div>
  );
}
