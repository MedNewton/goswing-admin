import { requireWorkspace } from "@/workspace/guards";
import { NewTeam } from "@/workspace/pending/NewTeam";
import { TeamScreen } from "@/features/team/TeamScreen";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewTeam ws={ws} />;
  return <TeamScreen ws={ws} />;
}
