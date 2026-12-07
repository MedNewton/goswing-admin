import { requireWorkspace } from "@/workspace/guards";
import { NewEvents } from "@/workspace/pending/NewEvents";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewEvents ws={ws} />;
  const { id } = await params;
  return (
    <Page>
      <PageHeader title="Event" sub={ws.partner.name} />
    </Page>
  );
}
