import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="reviews" />;
  return (
    <Page>
      <PageHeader title="Reviews" sub={ws.partner.name} />
    </Page>
  );
}
