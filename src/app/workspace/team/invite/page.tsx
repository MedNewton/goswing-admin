import { requireWorkspace } from "@/workspace/guards";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  return (
    <Page>
      <PageHeader title="Invite to the team" sub={ws.partner.name} />
    </Page>
  );
}
