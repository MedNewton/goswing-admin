/** Login, sign-up and onboarding: no site header (design partner-login-signup / partner-onboarding). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-bg">{children}</div>;
}
