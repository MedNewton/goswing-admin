import { requireWorkspace } from "@/workspace/guards";
import { NewTeam } from "@/workspace/pending/NewTeam";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewTeam ws={ws} />;
  return (
    <Page>
      <PageHeader title="Team & permissions" sub={ws.partner.name} />
    </Page>
  );
}
