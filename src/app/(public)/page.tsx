import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { SITE_URL } from "@/features/discovery/config";
import { HomePage } from "@/features/discovery/pages/HomePage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("home");
  return {
    title: { absolute: t("metaTitle") },
    description: t("metaDesc"),
    alternates: { canonical: `${SITE_URL}/` },
    openGraph: { type: "website", title: t("metaTitle"), description: t("metaDesc"), url: `${SITE_URL}/`, siteName: "GooSwing" },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <HomePage searchParams={await searchParams} />;
}
