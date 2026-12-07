import type { ReadyWorkspace } from "../guards";
import { Page, PageHeader } from "@/ui/Page";

/** Locked area while unverified (design newLocked). */
export async function NewLocked({ ws, from }: { ws: ReadyWorkspace; from?: string }) {
  return (
    <Page>
      <PageHeader title="NewLocked" sub={ws.partner.name} />
    </Page>
  );
}
