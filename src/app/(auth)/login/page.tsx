import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { AuthPage } from "@/features/onboarding/auth/AuthPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("auth");
  return { title: t("metaLogin") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <AuthPage mode="login" searchParams={searchParams} />;
}
