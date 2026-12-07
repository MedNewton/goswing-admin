import type { ReadyWorkspace } from "../guards";
import { Page, PageHeader } from "@/ui/Page";

/** Events list while unverified: drafts only (design newEvents). */
export async function NewEvents({ ws }: { ws: ReadyWorkspace }) {
  return (
    <Page>
      <PageHeader title="NewEvents" sub={ws.partner.name} />
    </Page>
  );
}
