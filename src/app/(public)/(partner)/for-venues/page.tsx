import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PartnerPage } from "@/features/site/partners/PartnerPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("partners");
  return { title: t("v_metaTitle"), description: t("v_metaDescription"), alternates: { canonical: "/for-venues" } };
}

export default function Page() {
  return <PartnerPage audience="venues" />;
}
