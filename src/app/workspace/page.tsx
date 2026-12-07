import { requireWorkspace } from "@/workspace/guards";
import { NewHome } from "@/workspace/pending/NewHome";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewHome ws={ws} />;
  return (
    <Page>
      <PageHeader title="Home" sub={ws.partner.name} />
    </Page>
  );
}
