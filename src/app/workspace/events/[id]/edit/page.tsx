import { requireWorkspace } from "@/workspace/guards";
import { NewCreateBlocked } from "@/workspace/pending/NewCreateBlocked";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewCreateBlocked ws={ws} />;
  const { id } = await params;
  return (
    <Page>
      <PageHeader title="Edit event" sub={ws.partner.name} />
    </Page>
  );
}
