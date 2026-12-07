import type { Metadata } from "next";
import { HelpCenter } from "@/features/site/help/HelpCenter";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("help");
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: { canonical: "/help" } };
}

/** Help center (design web-help). Contact form = route 226. */
export default function HelpPage() {
  return <HelpCenter />;
}
