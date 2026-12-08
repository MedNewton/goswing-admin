import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getT } from "@/i18n/server";
import { firstParam, safeRedirect } from "../links";
import { AuthHeader } from "./AuthHeader";
import { AuthPanel } from "./AuthPanel";
import { PartnerPitch } from "./PartnerPitch";

type Search = Record<string, string | string[] | undefined>;

async function siteOrigin(): Promise<string | undefined> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (!host) return undefined;
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  } catch {
    return undefined;
  }
}

/** `/login` and `/signup`: same page, two starting modes (design web-signup-wrapper). */
export async function AuthPage({ mode, searchParams }: { mode: "login" | "signup"; searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const redirectUrl = safeRedirect(firstParam(sp.redirect_url), await siteOrigin());
  const typeParam = firstParam(sp.type);
  const partnerType = typeParam === "venue" || typeParam === "organizer" ? typeParam : null;
  const emailParam = (firstParam(sp.email) ?? "").trim().slice(0, 254);
  const initialEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailParam) ? emailParam : "";

  const { userId } = await auth();
  if (userId) redirect(redirectUrl ?? (mode === "signup" ? (partnerType ? `/onboarding?type=${partnerType}` : "/onboarding") : "/workspace"));

  const t = await getT("auth");
  return (
    <>
      <AuthHeader homeLabel={t("homeAria")} pill={t("pillPartners")} />
      <main className="mx-auto w-full max-w-[1280px] px-4 pb-20 pt-6 sm:px-8 sm:pt-12">
        <div className="mx-auto grid max-w-[1180px] items-stretch gap-6 lg:grid-cols-2 lg:gap-7">
          <AuthPanel initialMode={mode} redirectUrl={redirectUrl} initialEmail={initialEmail} partnerType={partnerType} />
          <PartnerPitch />
        </div>
      </main>
    </>
  );
}
