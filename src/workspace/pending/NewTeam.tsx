import type { ReadyWorkspace } from "../guards";
import { Page, PageHeader } from "@/ui/Page";

/** Team while unverified (design newTeam). */
export async function NewTeam({ ws }: { ws: ReadyWorkspace }) {
  return (
    <Page>
      <PageHeader title="NewTeam" sub={ws.partner.name} />
    </Page>
  );
}
