import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { Page, PageHeader } from "@/ui/Page";

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="bookings" />;
  const { id } = await params;
  return (
    <Page>
      <PageHeader title="Booking" sub={ws.partner.name} />
    </Page>
  );
}
