import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getWorkspace } from "@/workspace/context";
import { Shell } from "@/workspace/shell/Shell";
import type { ShellData } from "@/workspace/shell/types";
import { ApiDown, MemberUseApp } from "@/workspace/states";

export const metadata: Metadata = { title: "Workspace", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const ws = await getWorkspace();
  if (!ws) redirect("/login");
  if (ws.needsOnboarding) redirect(ws.pendingInvitationCount > 0 ? "/onboarding/invitations" : "/onboarding");
  if (ws.partner && !ws.webWorkspace) return <MemberUseApp partnerName={ws.partner.name} />;

  const data: ShellData = {
    user: ws.user,
    partner: ws.partner
      ? { id: ws.partner.id, name: ws.partner.name, logoUrl: ws.partner.logoUrl, partnerType: ws.partner.partnerType, verificationStatus: ws.partner.verificationStatus, timeZone: ws.partner.timezone, agreement: ws.partner.agreement }
      : null,
    role: ws.role,
    isPending: ws.isPending,
    memberships: ws.memberships,
  };
  return <Shell data={data}>{ws.partner ? children : <ApiDown />}</Shell>;
}
