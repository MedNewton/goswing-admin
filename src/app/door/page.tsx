import { MainLayout } from "@/components/layout/MainLayout";
import { EventPickerList } from "@/components/eventOps/EventPickerList";
import { EVENT_SCREEN_ROLES, resolveRoleAccess } from "@/lib/auth/requireAdmin";
import { getManageableEvents } from "@/lib/data/eventContext";
import { getLocale, t } from "@/lib/i18n";
import type { EventHeader } from "@/types";

export const dynamic = "force-dynamic";

/** Door check-in hub: pick the event to scan for (admin, entrance_manager). */
export default async function DoorPage() {
  const { denied } = await resolveRoleAccess(EVENT_SCREEN_ROLES.door);
  if (denied) return denied;
  const locale = await getLocale();

  let events: EventHeader[] = [];
  try {
    events = await getManageableEvents();
  } catch {
    // Empty state
  }

  return (
    <MainLayout>
      <h1 className="text-2xl font-semibold text-gray-900">{t(locale, "door.hubTitle")}</h1>
      <p className="mb-6 mt-1 text-sm text-gray-500">{t(locale, "door.hubDescription")}</p>
      <section className="rounded-[2rem] border border-gray-200 bg-white shadow-lg shadow-gray-100">
        <EventPickerList
          locale={locale}
          events={events}
          links={[{ label: "door.openDoor", href: (eventId) => `/events/${eventId}/door` }]}
          emptyKey="eventPicker.empty"
        />
      </section>
    </MainLayout>
  );
}
