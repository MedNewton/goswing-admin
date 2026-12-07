import { Lock } from "lucide-react";
import { getT } from "@/i18n/server";
import { Card } from "@/ui/Card";
import { Page, PageHeader } from "@/ui/Page";
import { EmptyState } from "@/ui/States";
import { canManageTeam } from "@/workspace/context";
import { requireWorkspace } from "@/workspace/guards";
import { invitationsLive, loadPickableEvents } from "@/features/team/data";
import { InviteForm } from "@/features/team/InviteForm";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  const t = await getT("wsTeam");
  const header = (
    <PageHeader
      title={t("inviteTitle")}
      sub={t("inviteSub", { name: ws.partner.name })}
      crumbs={[{ label: t("crumbTeam"), href: "/workspace/team" }, { label: t("inviteTitle") }]}
    />
  );
  if (!canManageTeam(ws)) {
    return (
      <Page width="narrow">
        {header}
        <Card>
          <EmptyState icon={<Lock size={26} />} title={t("noAccessInvite")} />
        </Card>
      </Page>
    );
  }
  const [live, events] = await Promise.all([invitationsLive(), loadPickableEvents()]);
  return (
    <Page width="narrow">
      {header}
      <Card padding="lg">
        <InviteForm partnerName={ws.partner.name} events={events} legacy={!live} />
      </Card>
    </Page>
  );
}
