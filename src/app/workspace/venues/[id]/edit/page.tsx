import { requireWorkspace } from "@/workspace/guards";
import { NewVenue } from "@/workspace/pending/NewVenue";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewVenue ws={ws} />;
  const { id } = await params;
  return (
    <Page>
      <PageHeader title="Edit venue" sub={ws.partner.name} />
    </Page>
  );
}
