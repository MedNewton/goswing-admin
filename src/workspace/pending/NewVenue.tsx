import type { ReadyWorkspace } from "../guards";
import { Page, PageHeader } from "@/ui/Page";

/** Venues while unverified (design newVenue). */
export async function NewVenue({ ws }: { ws: ReadyWorkspace }) {
  return (
    <Page>
      <PageHeader title="NewVenue" sub={ws.partner.name} />
    </Page>
  );
}
