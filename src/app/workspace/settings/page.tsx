import { requireWorkspace } from "@/workspace/guards";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  return (
    <Page>
      <PageHeader title="Account settings" sub={ws.partner.name} />
    </Page>
  );
}
