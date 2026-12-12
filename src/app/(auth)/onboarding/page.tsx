import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getLocale, getT } from "@/i18n/server";
import { getWorkspace } from "@/workspace/context";
import { firstParam } from "@/features/onboarding/links";
import { getPlatformBits } from "@/features/onboarding/platform";
import { initialWizardState } from "@/features/onboarding/wizard/initial";
import { loadMusicTags, loadOnboarding, provisionUser } from "@/features/onboarding/wizard/data";
import { Wizard } from "@/features/onboarding/wizard/Wizard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("onboarding");
  return { title: t("metaTitle") };
}

type Search = Record<string, string | string[] | undefined>;

/** Partner onboarding (spec § D, routes 61 → 64 → 230 → 65). `?new=1` = an extra partner profile. */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const isNew = firstParam(sp.new) === "1";
  const { userId } = await auth();
  if (!userId) redirect(`/login?redirect_url=${encodeURIComponent(isNew ? "/onboarding?new=1" : "/onboarding")}`);

  const user = await currentUser();
  await provisionUser(user); // route 61, idempotent

  const ws = await getWorkspace();
  if (!isNew && ws?.partner && !ws.needsOnboarding) redirect("/workspace");
  if (!isNew && ws && ws.pendingInvitationCount > 0 && firstParam(sp.invites) !== "skip") redirect("/onboarding/invitations");

  const [raw, tags, platform, locale] = await Promise.all([loadOnboarding(), loadMusicTags(), getPlatformBits(), getLocale()]);
  const loginEmail = user?.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ?? ws?.user.email ?? "";
  const typeParam = firstParam(sp.type);
  const kind = typeParam === "venue" || typeParam === "organizer" ? typeParam : undefined;
  const initial = initialWizardState({ raw, isNew, locale, loginEmail, clerkName: user?.fullName ?? ws?.user.displayName ?? "", kind });

  return (
    <Wizard
      initial={initial}
      draftId={raw?.draft?.draftId ?? null}
      draftUpdatedAt={raw?.draft?.updatedAt ?? null}
      tags={tags}
      loginEmail={loginEmail}
      isNew={isNew}
      agreementVersion={platform.partnerAgreementVersion}
      reviewDays={platform.reviewBusinessDays}
    />
  );
}
