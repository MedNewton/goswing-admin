import type { ReadyWorkspace } from "../guards";
import { Page, PageHeader } from "@/ui/Page";

/** Setup checklist home for an unverified partner (design newHome). */
export async function NewHome({ ws }: { ws: ReadyWorkspace }) {
  return (
    <Page>
      <PageHeader title="NewHome" sub={ws.partner.name} />
    </Page>
  );
}
