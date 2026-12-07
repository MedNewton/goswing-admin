import type { Metadata } from "next";
import { requireWorkspace } from "@/workspace/guards";
import { getT } from "@/i18n/server";
import { Page } from "@/ui/Page";
import { topicsFor } from "@/features/help/content";
import { HelpCenter } from "@/features/help/HelpCenter";
import { SupportBlock } from "@/features/help/SupportBlock";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsHelp");
  return { title: t("title") };
}

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  return (
    <Page>
      <HelpCenter topics={topicsFor(ws.partner.partnerType)} />
      <SupportBlock email={ws.user.email} />
    </Page>
  );
}
