import "@/styles/globals.css";

import { ClerkProvider } from "@clerk/nextjs";
import { type Metadata, type Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { LocaleProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
import { ToastProvider } from "@/ui/Toast";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.gooswing.com"),
  title: { default: "GooSwing", template: "%s · GooSwing" },
  description: "Find the best nights out, book in one tap. Venues and organizers sell tickets and run the door with GooSwing.",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
};

export const viewport: Viewport = {
  themeColor: "#5B36F2",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={jakarta.variable}>
      <body>
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/signup"
          signInFallbackRedirectUrl="/workspace"
          signUpFallbackRedirectUrl="/onboarding"
        >
          <LocaleProvider locale={locale}>
            <ToastProvider>{children}</ToastProvider>
          </LocaleProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
