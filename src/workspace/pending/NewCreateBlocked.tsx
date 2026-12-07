import type { ReadyWorkspace } from "../guards";
import { Page, PageHeader } from "@/ui/Page";

/** Create event while unverified (design newCreateBlocked). */
export async function NewCreateBlocked({ ws }: { ws: ReadyWorkspace }) {
  return (
    <Page>
      <PageHeader title="NewCreateBlocked" sub={ws.partner.name} />
    </Page>
  );
}
