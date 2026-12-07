import { requireWorkspace } from "@/workspace/guards";
import { NewCreateBlocked } from "@/workspace/pending/NewCreateBlocked";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewCreateBlocked ws={ws} />;
  return (
    <Page>
      <PageHeader title="Create event" sub={ws.partner.name} />
    </Page>
  );
}
