import "server-only";

import { redirect } from "next/navigation";
import { getWorkspace, type Permission, type Workspace } from "./context";

export type ReadyWorkspace = Workspace & { partner: NonNullable<Workspace["partner"]> };

/**
 * Every workspace page starts with this. Signed out → /login, no partner → /onboarding.
 * The workspace layout already handled members (app only) and an unreachable API.
 */
export async function requireWorkspace(): Promise<ReadyWorkspace> {
  const ws = await getWorkspace();
  if (!ws) redirect("/login");
  if (ws.needsOnboarding) redirect("/onboarding");
  if (!ws.partner) redirect("/workspace");
  return ws as ReadyWorkspace;
}

export function hasPermission(ws: Workspace, p: Permission) {
  return ws.role === "owner" || ws.role === "admin" || ws.permissions.includes(p);
}
