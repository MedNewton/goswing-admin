import type { Metadata } from "next";
import { ArrowLeftRight, FileText, Landmark, ScanLine } from "lucide-react";
import { requireWorkspace } from "@/workspace/guards";
import { ComingSoonPayments } from "@/workspace/states";
import { getT } from "@/i18n/server";
import { SoonTeaser } from "@/features/finance/SoonTeaser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsFinance");
  return { title: t("financeTitle") };
}

/** Test mode (§ A.9): no money moves yet, so no figures. */
export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  const t = await getT("wsFinance");
  return (
    <>
      <ComingSoonPayments title={t("financeTitle")} sub={t("financeSub", { name: ws.partner.name })} />
      <SoonTeaser
        eyebrow={t("soonEyebrow")}
        title={t("soonTitle")}
        tag={t("soonTag")}
        items={[
          { icon: <Landmark size={19} />, title: t("f_balance"), body: t("f_balanceBody") },
          { icon: <ArrowLeftRight size={19} />, title: t("f_transactions"), body: t("f_transactionsBody") },
          { icon: <ScanLine size={19} />, title: t("f_door"), body: t("f_doorBody") },
          { icon: <FileText size={19} />, title: t("f_statements"), body: t("f_statementsBody") },
        ]}
      />
    </>
  );
}
