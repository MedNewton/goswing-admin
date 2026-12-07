import { requireWorkspace } from "@/workspace/guards";
import { NewEvents } from "@/workspace/pending/NewEvents";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewEvents ws={ws} />;
  return (
    <Page>
      <PageHeader title="Events" sub={ws.partner.name} />
    </Page>
  );
}
