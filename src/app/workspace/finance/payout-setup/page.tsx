import type { Metadata } from "next";
import { requireWorkspace } from "@/workspace/guards";
import { ComingSoonPayments } from "@/workspace/states";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsFinance");
  return { title: t("payoutSetupTitle") };
}

export default async function WorkspacePage() {
  await requireWorkspace();
  const t = await getT("wsFinance");
  return <ComingSoonPayments title={t("payoutSetupTitle")} sub={t("payoutSetupSub")} />;
}
