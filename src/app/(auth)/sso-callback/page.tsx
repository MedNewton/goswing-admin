import type { Metadata } from "next";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";
import { getT } from "@/i18n/server";
import { Spinner } from "@/ui/Button";

export const metadata: Metadata = { title: "GooSwing" };

/** Google / Apple come back here; Clerk finishes the sign-in or sign-up and redirects. */
export default async function SsoCallbackPage() {
  const t = await getT("auth");
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div role="status" className="flex flex-col items-center gap-3 text-center">
        <Spinner className="size-8 text-brand" />
        <h1 className="m-0 text-xl font-extrabold text-ink">{t("ssoTitle")}</h1>
        <p className="m-0 text-sm text-muted">{t("ssoSub")}</p>
      </div>
      <AuthenticateWithRedirectCallback
        signInFallbackRedirectUrl="/workspace"
        signUpFallbackRedirectUrl="/onboarding"
        continueSignUpUrl="/signup"
        signInUrl="/login"
        signUpUrl="/signup"
      />
    </main>
  );
}
