import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Login, sign-up, SSO callback and onboarding: no site header, each page brings its own top bar. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col bg-bg">{children}</div>;
}
