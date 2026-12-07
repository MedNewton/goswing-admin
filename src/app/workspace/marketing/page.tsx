import type { Metadata } from "next";
import { Bell, Link2, Mail, Share2, Sparkles } from "lucide-react";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { ComingSoonPage } from "@/workspace/states";
import { getT } from "@/i18n/server";
import { SoonTeaser } from "@/features/finance/SoonTeaser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsFinance");
  return { title: t("marketingTitle") };
}

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="marketing" />;
  const t = await getT("wsFinance");
  return (
    <>
      <ComingSoonPage title={t("marketingTitle")} sub={t("marketingSub")} body={t("marketingBody")} />
      <SoonTeaser
        eyebrow={t("soonEyebrow")}
        title={t("marketingTitle")}
        tag={t("soonTag")}
        items={[
          { icon: <Bell size={19} />, title: t("m_push"), body: t("m_pushBody") },
          { icon: <Mail size={19} />, title: t("m_email"), body: t("m_emailBody") },
          { icon: <Link2 size={19} />, title: t("m_links"), body: t("m_linksBody") },
          { icon: <Sparkles size={19} />, title: t("m_featured"), body: t("m_featuredBody") },
          { icon: <Share2 size={19} />, title: t("m_kit"), body: t("m_kitBody") },
        ]}
      />
    </>
  );
}
