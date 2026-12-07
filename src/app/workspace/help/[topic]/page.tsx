import { requireWorkspace } from "@/workspace/guards";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage({ params }: { params: Promise<{ topic: string }> }) {
  const ws = await requireWorkspace();
  const { topic } = await params;
  return (
    <Page>
      <PageHeader title="Help article" sub={ws.partner.name} />
    </Page>
  );
}
