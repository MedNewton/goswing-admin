import { notFound } from "next/navigation";
import { MainLayout } from "@/components/layout/MainLayout";
import { EventOpsHeader } from "@/components/eventOps/EventOpsHeader";
import { eventOpsBack } from "@/components/eventOps/backLink";
import { LineupEditor } from "@/components/lineup/LineupEditor";
import { EVENT_SCREEN_ROLES, resolveRoleAccess } from "@/lib/auth/requireAdmin";
import { getEventLineup } from "@/lib/data/artists";
import { getEventContext } from "@/lib/data/eventContext";
import { getLocale } from "@/lib/i18n";
import type { LineupEntry } from "@/types";

export const dynamic = "force-dynamic";

/** Line-up editor (route 175) — roles admin and dj (§ L.6). */
export default async function EventLineupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role, denied } = await resolveRoleAccess(EVENT_SCREEN_ROLES.lineup);
  if (denied) return denied;
  const locale = await getLocale();

  const context = await getEventContext(id);
  if (!context) notFound();

  let lineup: LineupEntry[] = [];
  let loadError = false;
  try {
    lineup = await getEventLineup(id);
  } catch (error) {
    console.error("[EventLineupPage] line-up fetch failed", error);
    loadError = true;
  }

  const back = eventOpsBack(id, role);
  return (
    <MainLayout>
      <EventOpsHeader
        locale={locale}
        role={role}
        event={context.header}
        active="lineup"
        backHref={back.href}
        backLabel={back.label}
      />
      <LineupEditor eventId={id} initialLineup={lineup} loadError={loadError} />
    </MainLayout>
  );
}
