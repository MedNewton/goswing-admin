import { requireWorkspace } from "@/workspace/guards";
import { NewVenue } from "@/workspace/pending/NewVenue";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewVenue ws={ws} />;
  return (
    <Page>
      <PageHeader title="Venues" sub={ws.partner.name} />
    </Page>
  );
}
