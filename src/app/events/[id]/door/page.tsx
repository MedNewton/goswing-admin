import { notFound } from "next/navigation";
import { MainLayout } from "@/components/layout/MainLayout";
import { DoorPageClient } from "@/components/door/DoorPageClient";
import { EventOpsHeader } from "@/components/eventOps/EventOpsHeader";
import { eventOpsBack } from "@/components/eventOps/backLink";
import { isApiError } from "@/lib/api/client";
import { EVENT_SCREEN_ROLES, resolveRoleAccess } from "@/lib/auth/requireAdmin";
import { getCheckinSummary } from "@/lib/data/attendees";
import { getGuests, type GuestPage } from "@/lib/data/door";
import { getEventContext } from "@/lib/data/eventContext";
import { getLocale, t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/** Door check-in (routes 182–185) — roles admin and entrance_manager. */
export default async function EventDoorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role, denied } = await resolveRoleAccess(EVENT_SCREEN_ROLES.door);
  if (denied) return denied;
  const locale = await getLocale();

  const context = await getEventContext(id);
  if (!context) notFound();

  let guests: GuestPage | null = null;
  let guestsError: string | null = null;
  const [summary] = await Promise.all([
    getCheckinSummary()
      .then((items) => items.find((s) => s.eventId === id) ?? null)
      .catch(() => null),
    getGuests(id).then(
      (page) => { guests = page; },
      (error: unknown) => {
        guestsError =
          isApiError(error) && error.status === 403
            ? t(locale, "apiError.forbidden")
            : error instanceof Error
              ? error.message
              : t(locale, "apiError.generic");
      },
    ),
  ]);

  const back = eventOpsBack(id, role);
  return (
    <MainLayout>
      <EventOpsHeader
        locale={locale}
        role={role}
        event={context.header}
        active="door"
        backHref={back.href}
        backLabel={back.label}
      />
      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
              {t(locale, "door.stats.reservations")}
            </p>
            <p className="mt-2 text-2xl font-semibold text-gray-950">{summary.totalReservations}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
              {t(locale, "door.stats.checkedIn")}
            </p>
            <p className="mt-2 text-2xl font-semibold text-gray-950">{summary.checkedIn}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-red-600">
              {t(locale, "door.stats.cancelled")}
            </p>
            <p className="mt-2 text-2xl font-semibold text-gray-950">{summary.cancelled}</p>
          </div>
        </div>
      )}
      <DoorPageClient
        eventId={id}
        currency={context.header.currency}
        initialGuests={guests}
        initialGuestsError={guestsError}
      />
    </MainLayout>
  );
}
